// TODO: /api/voice/token. See docs/course-cram-plan.md (Architecture) for what this route does.
export async function POST() {
  return Response.json({ error: "not_implemented", route: "/api/voice/token" }, { status: 501 });
}
