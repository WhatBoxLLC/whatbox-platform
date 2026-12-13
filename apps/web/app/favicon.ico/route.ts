// Browsers ask for /favicon.ico on their own, whatever the page says.
import { brandResponse } from '../../lib/brand';

export const dynamic = 'force-dynamic';

export async function GET() {
  return brandResponse('favicon.ico');
}
