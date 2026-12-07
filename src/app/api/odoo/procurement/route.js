import { NextResponse } from 'next/server';
import { searchRead } from '@/lib/odoo/client';
import { mapProcurementData } from '@/lib/odoo/mappers';
import { handleOdooRouteError } from '@/lib/odoo/routeHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(500, Math.max(1, Number(searchParams.get('limit')) || 100));

    const purchaseOrders = await searchRead(
      'purchase.order',
      [['state', 'in', ['purchase', 'done', 'to approve']]],
      [
        'name',
        'partner_id',
        'company_id',
        'date_order',
        'date_planned',
        'amount_total',
        'currency_id',
        'state',
        'origin',
        'partner_ref',
        'payment_term_id',
      ],
      { limit, order: 'date_order desc' },
    );

    const poIds = purchaseOrders.map((po) => po.id);
    const partnerIds = [
      ...new Set(
        purchaseOrders
          .map((po) => (Array.isArray(po.partner_id) ? po.partner_id[0] : null))
          .filter(Boolean),
      ),
    ];
    const poNames = purchaseOrders.map((po) => po.name).filter(Boolean);

    const [orderLines, partners, currencies, pickings] = await Promise.all([
      poIds.length
        ? searchRead(
            'purchase.order.line',
            [['order_id', 'in', poIds]],
            ['order_id', 'name', 'product_qty', 'price_subtotal'],
            { limit: 1000 },
          )
        : [],
      partnerIds.length
        ? searchRead('res.partner', [['id', 'in', partnerIds]], ['name', 'email', 'phone'], {
            limit: 500,
          })
        : [],
      searchRead(
        'res.currency',
        [['name', 'in', ['SAR', 'USD', 'EUR', 'AED']]],
        ['name', 'rate'],
        { limit: 10 },
      ).catch(() => []),
      poNames.length
        ? searchRead(
            'stock.picking',
            [['origin', 'in', poNames]],
            ['name', 'origin', 'scheduled_date', 'date_deadline', 'date_done', 'state'],
            { limit: 500, order: 'scheduled_date desc' },
          ).catch(() => [])
        : [],
    ]);

    const mapped = mapProcurementData({
      purchaseOrders,
      orderLines,
      partners,
      pickings,
      currencies,
    });

    return NextResponse.json({
      ...mapped,
      syncedAt: new Date().toISOString(),
      counts: {
        projects: mapped.projects.length,
        orders: mapped.orders.length,
        shipments: mapped.shipments.length,
      },
    });
  } catch (error) {
    return handleOdooRouteError(error);
  }
}
