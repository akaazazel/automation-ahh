// Runs once when the Next.js server starts.
export async function register() {
    if (process.env.NEXT_RUNTIME !== "nodejs") return;

    const { startTunnel } = await import("@/lib/tunnel/manager");
    // Fire and forget: don't delay server startup waiting for the tunnel.
    void startTunnel();
}
