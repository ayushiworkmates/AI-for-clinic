export function logInfo(message, obj = null) {
    console.log(`ℹ️  ${message}`, obj || '');
}

export function logError(message, error = null) {
    console.error(`❌  ${message}`, error || '');
}

export function logDebug(message, obj = null) {
    if (process.env.DEBUG === 'true') {
        console.debug(`🐞  ${message}`, obj || '');
    }
}
