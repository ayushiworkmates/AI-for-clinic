import { twilioClient } from '../config/twilio.js';
import { TWILIO_NUMBER, NGROK_URL } from '../config/env.js';

export default async function callRoutes(fastify) {
    fastify.post('/make_call', async (request, reply) => {
        const { to } = request.body;
        if (!to) return reply.code(400).send({ error: "Missing 'to' number" });

        try {
            const call = await twilioClient.calls.create({
                from: TWILIO_NUMBER,
                to,
                url: `${NGROK_URL}/incoming-call`,
            });
            return reply.send(call);
        } catch (err) {
            return reply.code(500).send({ error: err.message });
        }
    });

    fastify.all('/incoming-call', async (request, reply) => {
        const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
      <Response>
        <Say voice="Google.en-US-Chirp3-HD-Aoede">Connecting you to the AI assistant...</Say>
        <Connect><Stream url="wss://${request.headers.host}/media-stream" /></Connect>
      </Response>`;
        reply.type('text/xml').send(twimlResponse);
    });
}
