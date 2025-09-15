import WebSocket from 'ws';
import { OPENAI_API_KEY } from '../config/env.js';
import { TOOLS } from '../services/tools.js';
import { logInfo, logError, logDebug } from '../utils/logger.js';

const VOICE = 'alloy';
const TEMPERATURE = 0.3;

const LOG_EVENT_TYPES = [
    'error',
    'response.content.done',
    'rate_limits.updated',
    'response.done',
    'input_audio_buffer.committed',
    'input_audio_buffer.speech_stopped',
    'input_audio_buffer.speech_started',
    'session.created',
    'session.updated',
    'conversation.item.input_audio_transcription.completed'
];

const SHOW_TIMING_MATH = false;

export default async function websocketRoutes(fastify) {
    fastify.get('/media-stream', { websocket: true }, (connection, req) => {
        logInfo('📡 Client connected to /media-stream');

        // Connection-specific state
        let streamSid = null;
        let latestMediaTimestamp = 0;
        let lastAssistantItem = null;
        let markQueue = [];
        let responseStartTimestampTwilio = null;

        // Connect to OpenAI Realtime
        const openAiWs = new WebSocket(
            `wss://api.openai.com/v1/realtime?model=gpt-4o-mini-realtime-preview-2024-12-17&temperature=${TEMPERATURE}`,
            { headers: { Authorization: `Bearer ${OPENAI_API_KEY}` } }
        );

        // Initialize OpenAI session
        const initializeSession = () => {
            const sessionUpdate = {
                type: 'session.update',
                session: {
                    type: 'realtime',
                    model: "gpt-4o-mini-realtime-preview-2024-12-17",
                    output_modalities: ["audio"],
                    audio: {
                        input: { format: { type: 'audio/pcmu' }, turn_detection: { type: "server_vad" } },
                        output: { format: { type: 'audio/pcmu' }, voice: VOICE },
                    },
                    instructions: `You are a helpful AI assistant for a hospital knowledge base. 
          Use the search_database tool to find information. If unavailable, say "I don't have that information."`,
                    tools: [
                        {
                            type: "function",
                            name: "search_database",
                            description: "Search the hospital knowledge database for relevant information",
                            parameters: {
                                type: "object",
                                properties: {
                                    query: { type: "string", description: "The search query" }
                                },
                                required: ["query"]
                            }
                        }
                    ],
                    tool_choice: "auto"
                },
            };
            openAiWs.send(JSON.stringify(sessionUpdate));
            logDebug('✅ Sent session.update to OpenAI');
        };

        // Handle speech start → truncate AI response
        const handleSpeechStartedEvent = () => {
            if (markQueue.length > 0 && responseStartTimestampTwilio != null) {
                const elapsedTime = latestMediaTimestamp - responseStartTimestampTwilio;
                if (SHOW_TIMING_MATH) {
                    logDebug(`Truncate calc: ${latestMediaTimestamp} - ${responseStartTimestampTwilio} = ${elapsedTime}ms`);
                }

                if (lastAssistantItem) {
                    const truncateEvent = {
                        type: 'conversation.item.truncate',
                        item_id: lastAssistantItem,
                        content_index: 0,
                        audio_end_ms: elapsedTime
                    };
                    openAiWs.send(JSON.stringify(truncateEvent));
                }

                connection.send(JSON.stringify({ event: 'clear', streamSid }));
                markQueue = [];
                lastAssistantItem = null;
                responseStartTimestampTwilio = null;
            }
        };

        const sendMark = () => {
            if (streamSid) {
                const markEvent = {
                    event: 'mark',
                    streamSid,
                    mark: { name: 'responsePart' }
                };
                connection.send(JSON.stringify(markEvent));
                markQueue.push('responsePart');
            }
        };

        // OpenAI WebSocket events
        openAiWs.on('open', () => {
            logInfo('🤝 Connected to OpenAI Realtime API');
            setTimeout(initializeSession, 100);
        });

        openAiWs.on('message', async (data) => {
            try {
                const response = JSON.parse(data);

                if (LOG_EVENT_TYPES.includes(response.type)) {
                    logDebug(`Event: ${response.type}`, response);
                }

                // Handle function call
                if (response.type === "response.done") {
                    const outputs = response.response.output;
                    const functionCall = outputs.find(o => o.type === "function_call");

                    if (functionCall && TOOLS[functionCall.name]) {
                        logInfo(`🛠 Function call detected: ${functionCall.name}`);
                        const result = await TOOLS[functionCall.name](JSON.parse(functionCall.arguments));

                        const conversationItemCreate = {
                            type: "conversation.item.create",
                            item: {
                                type: "function_call_output",
                                call_id: functionCall.call_id,
                                output: result,
                            },
                        };

                        openAiWs.send(JSON.stringify(conversationItemCreate));
                        openAiWs.send(JSON.stringify({ type: "response.create" }));
                    }
                }

                // Send AI audio to Twilio
                if (response.type === 'response.output_audio.delta' && response.delta) {
                    connection.send(JSON.stringify({
                        event: 'media',
                        streamSid,
                        media: { payload: response.delta }
                    }));

                    if (!responseStartTimestampTwilio) {
                        responseStartTimestampTwilio = latestMediaTimestamp;
                    }

                    if (response.item_id) lastAssistantItem = response.item_id;
                    sendMark();
                }

                if (response.type === 'input_audio_buffer.speech_started') {
                    handleSpeechStartedEvent();
                }

            } catch (err) {
                logError('❌ Error processing OpenAI message', err);
            }
        });

        // Twilio messages
        connection.on('message', (message) => {
            try {
                const data = JSON.parse(message.toString());

                switch (data.event) {
                    case 'media':
                        latestMediaTimestamp = data.media.timestamp;
                        if (openAiWs.readyState === WebSocket.OPEN) {
                            openAiWs.send(JSON.stringify({
                                type: 'input_audio_buffer.append',
                                audio: data.media.payload
                            }));
                        }
                        break;
                    case 'start':
                        streamSid = data.start.streamSid;
                        logInfo(`▶️ Stream started: ${streamSid}`);
                        responseStartTimestampTwilio = null;
                        latestMediaTimestamp = 0;
                        break;
                    case 'mark':
                        if (markQueue.length > 0) markQueue.shift();
                        break;
                    default:
                        logDebug(`Non-media event: ${data.event}`);
                }
            } catch (err) {
                logError('❌ Error parsing Twilio message', err);
            }
        });

        // Cleanup
        connection.on('close', () => {
            if (openAiWs.readyState === WebSocket.OPEN) openAiWs.close();
            logInfo('❎ Client disconnected');
        });

        openAiWs.on('close', () => logInfo('🔌 Disconnected from OpenAI Realtime API'));
        openAiWs.on('error', (err) => logError('❌ OpenAI WebSocket error', err));
    });
}
