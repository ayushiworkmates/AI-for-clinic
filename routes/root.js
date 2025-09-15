export default async function rootRoutes(fastify) {
    fastify.get('/', async () => {
        return { message: 'Twilio Media Stream Server with Pinecone Integration is running!' };
    });
}
