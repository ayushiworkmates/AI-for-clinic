import { Pinecone } from '@pinecone-database/pinecone';
import { PINECONE_API_KEY, PINECONE_INDEX } from './env.js';

const pinecone = new Pinecone({ apiKey: PINECONE_API_KEY });
export const index = pinecone.Index(PINECONE_INDEX);
