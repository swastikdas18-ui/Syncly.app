from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def read(path):
    return (ROOT / path).read_text(encoding="utf-8")

migration = read("supabase/migrations/026_agent_simulation_review.sql")
server_helper = read("lib/agent-simulations/server.ts")
list_route = read("app/api/agent-simulations/route.ts")
publish_route = read("app/api/agent-simulations/[batchId]/publish/route.ts")
message_route = read("app/api/channels/[channelId]/messages/route.ts")
chat_component = read("src/components/ChannelChat.tsx")
initial_batch = read("lib/agent-simulations/devhub-initial-batch.ts")
types = read("src/types.ts")

checks = {
    "simulation data uses dedicated tables": "agent_simulation_batches" in migration and "agent_simulation_messages" in migration and "public.messages" not in migration,
    "simulation data is service-role-only": "enable row level security" in migration and "revoke all" in migration and "to service_role" in migration,
    "only owners/admins can use simulator APIs": "auth.role !== 'owner' && auth.role !== 'admin'" in server_helper,
    "draft creation validates channels against active tenant": ".eq('tenant_id', auth.activeTenantId)" in list_route and "target channel does not belong" in list_route,
    "draft batch is review-only by default": "status: 'review'" in list_route and "review_required: true" in list_route,
    "publishing requires complete batch and review status": "messages.length !== batch.message_count" in publish_route and "batch.status !== 'review'" in publish_route,
    "channel API filters to published simulation batches": "agent_simulation_batches" in message_route and "published" in message_route,
    "chat visibly labels simulated agents": "SIMULATION · AI AGENT" in chat_component and "isSimulated" in types,
    "initial batch contains 30 messages and 8 personas": initial_batch.count("channelId:") == 30 and initial_batch.count("{ key:") == 8,
    "initial batch uses the four existing DevHub channels": all("channelId: '" + channel + "'" in initial_batch for channel in ["general", "project-collaboration", "help-desk", "announcement"]),
}
for name, passed in checks.items():
    print(("PASS" if passed else "FAIL") + " - " + name)
if not all(checks.values()):
    raise SystemExit(1)
