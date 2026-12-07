import { NextResponse } from 'next/server';
import { searchRead } from '@/lib/odoo/client';
import { mapAccountsData } from '@/lib/odoo/mappers';
import { handleOdooRouteError } from '@/lib/odoo/routeHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(500, Math.max(1, Number(searchParams.get('limit')) || 150));

    const [journals, moves] = await Promise.all([
      searchRead(
        'account.journal',
        [['type', 'in', ['bank', 'cash']]],
        ['name', 'type', 'bank_id'],
        { limit: 100 },
      ),
      searchRead(
        'account.move',
        [
          ['move_type', 'in', ['out_invoice', 'in_invoice', 'in_refund']],
          ['state', '=', 'posted'],
        ],
        [
          'name',
          'ref',
          'move_type',
          'partner_id',
          'invoice_date',
          'invoice_date_due',
          'date',
          'amount_total',
          'amount_residual',
          'state',
          'payment_state',
          'invoice_origin',
          'payment_reference',
        ],
        { limit, order: 'invoice_date desc' },
      ),
    ]);

    const mapped = mapAccountsData({ journals, moves });

    return NextResponse.json({
      ...mapped,
      syncedAt: new Date().toISOString(),
      counts: {
        accounts: mapped.accounts.length,
        liabilities: mapped.liabilities.length,
        invoices: mapped.invoices.length,
      },
    });
  } catch (error) {
    return handleOdooRouteError(error);
  }
}
