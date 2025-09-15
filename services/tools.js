import { searchDatabase } from './search.js';

export const TOOLS = {
    search_database: async ({ query }) => {
        console.log('🔍 Searching DB:', query);
        return await searchDatabase(query);
    }
};
