// GenRank.com API 프록시. 키는 서버 환경변수에만 둔다(저장소·브라우저 금지).
// 쓴 경로: GET /api/v2/categories?q=... -> GET /api/v2/categories/{key}/rankings
// 문서: https://www.genrank.com/data/api
const BASE = "https://www.genrank.com/api/v2";

async function genrank(path) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
  });
  if (!res.ok) throw new Error(`GenRank ${res.status}`);
  return res.json();
}

export default async function handler(req, res) {
  if (!process.env.GENRANK_API_KEY) {
    return res.status(503).json({ error: "GENRANK_API_KEY not set" });
  }
  const q = String(req.query.q || "").slice(0, 100);
  if (q.length < 2) return res.status(400).json({ error: "q too short" });
  try {
    const found = await genrank(
      `/categories?language=ko&q=${encodeURIComponent(q)}&limit=5`);
    const cat = (found.categories || [])[0];
    if (!cat) return res.status(404).json({ error: "category not found" });
    const data = await genrank(
      `/categories/${encodeURIComponent(cat.key)}/rankings?language=ko&limit=10`);
    // 주간 데이터는 한 주 동안 안 바뀌므로 길게 캐시해 호출 한도를 아낀다.
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json({
      category: data.category?.name_ko || cat.name_ko || q,
      categoryKey: cat.key,
      weekStart: data.week_start || null,
      rankings: (data.rankings || []).map((r) => ({
        name: r.name, rank: r.rank, previousRank: r.previous_rank ?? null,
      })),
    });
  } catch (e) {
    return res.status(502).json({ error: "GenRank API unavailable" });
  }
}
