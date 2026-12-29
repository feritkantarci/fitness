import { gatewayHandler } from '@/server/bridge/gateway-handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return gatewayHandler(request);
}

export async function POST(request: Request): Promise<Response> {
  return gatewayHandler(request);
}

export async function OPTIONS(request: Request): Promise<Response> {
  return gatewayHandler(request);
}
