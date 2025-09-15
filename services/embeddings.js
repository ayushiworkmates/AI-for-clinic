import { InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { bedrockClient } from '../config/bedrock.js';
import { EMBED_MODEL_ID } from '../config/env.js';
import { normalizeVector } from '../utils/normalize.js';

export async function titanEmbed(text) {
    try {
        const command = new InvokeModelCommand({
            modelId: EMBED_MODEL_ID,
            contentType: "application/json",
            accept: "application/json",
            body: JSON.stringify({ inputText: text }),
        });

        const response = await bedrockClient.send(command);
        const result = JSON.parse(new TextDecoder().decode(response.body));

        const embedding = result.embedding || result.vector || [];
        return normalizeVector(embedding);
    } catch (err) {
        console.error('❌ Titan embed error:', err.message);
        return [];
    }
}
