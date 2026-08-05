export default {
    async fetch(request, env) {
        if (request.method !== "POST") {
            return new Response("method not allowed", { status: 405 });
        }

        const key = request.headers.get("x-proxy-key");
        if (!key) return new Response("missing x-proxy-key header", { status: 401 });
        if (key !== env.PROXY_KEY) return new Response("invalid x-proxy-key", { status: 401 });

        const url = new URL(request.url);
        const target = "https://discord.com/api/webhooks" + url.pathname + url.search;

        return fetch(target, {
            method: "POST",
            headers: { "content-type": request.headers.get("content-type") || "application/json" },
            body: request.body,
        });
    },
};
