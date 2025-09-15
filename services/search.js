import { index } from '../config/pinecone.js';
import { titanEmbed } from './embeddings.js';

export async function searchPinecone(query, topK = 10, minScore = 0.05) {
    const embedding = await titanEmbed(query);
    if (!embedding.length) return [];

    const res = await index.query({
        vector: embedding,
        topK,
        includeMetadata: true,
    });

    return (res.matches || []).filter(m => m.score >= minScore);
}

export async function searchDatabase(query) {
    const results = await searchPinecone(query);
    if (!results.length) return "NO_RELEVANT_INFORMATION";

    return results
        .map(r => r.metadata?.text_preview || r.metadata?.text || r.metadata?.content || r.metadata?.answer || JSON.stringify(r.metadata))
        .join("\n\n");
}
