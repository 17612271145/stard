const QIANFAN_SEARCH_URL = 'https://qianfan.baidubce.com/v2/ai_search/web_search';

export interface QianfanSearchResult {
    title: string;
    link: string;
    snippet: string;
}

function truncateQuery(query: string, maxUnits = 72): string {
    let units = 0;
    let result = '';
    for (const char of query) {
        const charUnits = /^[\x00-\xff]$/.test(char) ? 1 : 2;
        if (units + charUnits > maxUnits) break;
        result += char;
        units += charUnits;
    }
    return result;
}

export async function search(query: string): Promise<QianfanSearchResult[]> {
    const apiKey = process.env.QIANFAN_API_KEY;
    if (!apiKey) {
        throw new Error('缺少 QIANFAN_API_KEY，请在 .env.local 中配置');
    }

    const response = await fetch(QIANFAN_SEARCH_URL, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            messages: [{ role: 'user', content: truncateQuery(query) }],
            search_source: 'baidu_search_v2',
            edition: 'standard',
            resource_type_filter: [{ type: 'web', top_k: 5 }],
        }),
    });

    if (!response.ok) {
        const detail = await response.text();
        throw new Error(`百度千帆搜索请求失败（${response.status}）：${detail}`);
    }

    const data = await response.json() as {
        references?: Array<{
            title?: string;
            url?: string;
            link?: string;
            snippet?: string;
            content?: string;
        }>;
    };

    return (data.references ?? []).slice(0, 5).map(item => ({
        title: item.title ?? '',
        link: item.url ?? item.link ?? '',
        snippet: item.snippet ?? item.content ?? '',
    }));
}
