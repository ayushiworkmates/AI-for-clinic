import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { AWS_REGION } from './env.js';

export const bedrockClient = new BedrockRuntimeClient({ region: AWS_REGION || "us-east-1" });
