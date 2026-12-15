import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    serverExternalPackages: ["cloudflared"],
    async redirects() {
        return [
            {
                source: "/",
                destination: "/workflows",
                permanent: false,
            },
        ];
    },
};

export default nextConfig;
