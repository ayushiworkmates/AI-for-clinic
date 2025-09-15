import dotenv from 'dotenv';
dotenv.config();

export const {
    OPENAI_API_KEY,
    EMBED_MODEL_ID,
    PINECONE_API_KEY,
    PINECONE_INDEX,
    AWS_REGION,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_NUMBER,
    NGROK_URL,
    PORT
} = process.env;
