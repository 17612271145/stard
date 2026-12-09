const FALLBACK_IMAGE = 'https://res.bearbobo.com/resource/upload/vNg4ALJv/6659895-ox36cbkajrr.png';

interface CogViewResponse {
    data?: Array<{
        url?: string;
        file_url?: string;
    }>;
    error?: string | {
        message?: string;
    };
    message?: string;
}

export async function generateImage(prompt: string): Promise<{ error: string, url: string }> {
    const apiKey = process.env.VITE_COGVIEW_API_KEY;
    if (!apiKey) {
        return {
            error: '缺少 VITE_COGVIEW_API_KEY，请在 .env.local 中配置',
            url: FALLBACK_IMAGE,
        };
    }

    const endpoint = (process.env.VITE_COGVIEW_END_POINT || 'https://open.bigmodel.cn/api/paas/v4')
        .replace(/\/+$/, '');
    const modelName = process.env.VITE_COGVIEW_MODEL_NAME || 'cogview-3-flash';

    try {
        const res = await fetch(`${endpoint}/images/generations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: modelName,
                prompt,
                size: '1024x1024',
            }),
        });

        const result = await res.json() as CogViewResponse;
        if (!res.ok) {
            const message = typeof result.error === 'string'
                ? result.error
                : result.error?.message || result.message || `HTTP ${res.status}`;
            return {
                error: message,
                url: FALLBACK_IMAGE,
            };
        }

        const url = result.data?.[0]?.url || result.data?.[0]?.file_url;
        if (!url) {
            return {
                error: 'No result',
                url: FALLBACK_IMAGE,
            };
        }

        return {
            error: '',
            url,
        };
    } catch (error) {
        return {
            error: error instanceof Error ? error.message : String(error),
            url: FALLBACK_IMAGE,
        };
    }
}
