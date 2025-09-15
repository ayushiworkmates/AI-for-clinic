import Fastify from 'fastify';
import fastifyFormBody from '@fastify/formbody';
import fastifyWs from '@fastify/websocket';
import dotenv from 'dotenv';

import rootRoutes from './routes/root.js';
import callRoutes from './routes/call.js';
import websocketRoutes from './routes/websocket.js';

// Load .env
dotenv.config();

const PORT = process.env.PORT || 5000;

const fastify = Fastify();
fastify.register(fastifyFormBody);
fastify.register(fastifyWs);

// Register routes
fastify.register(rootRoutes);
fastify.register(callRoutes);
fastify.register(websocketRoutes);

fastify.listen({ port: PORT }, (err) => {
    if (err) {
        console.error(err);
        process.exit(1);
    }
    console.log(`🚀 Server running on port ${PORT}`);
});
