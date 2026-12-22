const revokedTokens = new Map();

const purgeExpiredTokens = () => {
    const now = Date.now();
    for (const [token, expiresAt] of revokedTokens.entries()) {
        if (expiresAt <= now) {
            revokedTokens.delete(token);
        }
    }
};

export const revokeToken = (token, expiresAtMs) => {
    if (!token) {
        return;
    }

    purgeExpiredTokens();
    const expiry = typeof expiresAtMs === "number" && expiresAtMs > Date.now()
        ? expiresAtMs
        : Date.now() + 3600 * 1000;
    revokedTokens.set(token, expiry);
};

export const isTokenRevoked = (token) => {
    if (!token) {
        return false;
    }

    const expiresAt = revokedTokens.get(token);
    if (expiresAt === undefined) {
        return false;
    }

    if (expiresAt <= Date.now()) {
        revokedTokens.delete(token);
        return false;
    }

    return true;
};

export const clearRevokedTokens = () => {
    revokedTokens.clear();
};
