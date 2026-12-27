/**
 * Laporan omzet — dihitung selalu dari tabel payments (sumber kebenaran).
 * Periode: harian (hari ini), mingguan (awal minggu ini), bulanan (awal bulan ini).
 */
import { error } from '@sveltejs/kit';
import { desc, eq, sql } from 'drizzle-orm';

import { db } from '#lib/server/db';
import { customers, orders, payments } from '#lib/server/db/schema';
import { METODE_LABEL } from '#lib/format';

const PERIODE = ['harian', 'mingguan', 'bulanan', 'kustom'] as const;
type Periode = (typeof PERIODE)[number];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function rangeStart(periode: Exclude<Periode, 'kustom'>): string {
	const d = new Date();
	if (periode === 'harian') {
		d.setHours(0, 0, 0, 0);
	} else if (periode === 'mingguan') {
		// Awal minggu: Senin
		const day = (d.getDay() + 6) % 7;
		d.setDate(d.getDate() - day);
		d.setHours(0, 0, 0, 0);
	} else {
		d.setDate(1);
		d.setHours(0, 0, 0, 0);
	}
	return d.toISOString();
}

export const load = async ({ locals, url }) => {
	const role = locals.user?.role;
	if (role !== 'owner' && role !== 'admin') throw error(403, 'Akses ditolak');

	const dariParam = url.searchParams.get('dari')?.trim() ?? '';
	const sampaiParam = url.searchParams.get('sampai')?.trim() ?? '';
	const hasCustom = DATE_RE.test(dariParam) || DATE_RE.test(sampaiParam);

	const p = url.searchParams.get('periode');
	const periode: Periode = hasCustom
		? 'kustom'
		: PERIODE.includes(p as Periode) && p !== 'kustom'
			? (p as Periode)
			: 'harian';

	const todayStr = new Date().toISOString().slice(0, 10);
	const dari = DATE_RE.test(dariParam) ? dariParam : todayStr;
	const sampai = DATE_RE.test(sampaiParam) ? sampaiParam : todayStr;

	let mulai: string;
	let akhir: string | null = null;
	if (periode === 'kustom') {
		const [startStr, endStr] = dari <= sampai ? [dari, sampai] : [sampai, dari];
		mulai = new Date(`${startStr}T00:00:00`).toISOString();
		akhir = new Date(`${endStr}T23:59:59.999`).toISOString();
	} else {
		mulai = rangeStart(periode);
	}

	const whereClause = akhir
		? sql`${payments.paidAt} >= ${mulai} and ${payments.paidAt} <= ${akhir}`
		: sql`${payments.paidAt} >= ${mulai}`;

	const rows = await db
		.select({
			id: payments.id,
			method: payments.method,
			amount: payments.amount,
			paidAt: payments.paidAt,
			description: orders.description,
			orderId: orders.id,
			customerName: customers.name
		})
		.from(payments)
		.leftJoin(orders, eq(payments.orderId, orders.id))
		.leftJoin(customers, eq(orders.customerId, customers.id))
		.where(whereClause)
		.orderBy(desc(payments.paidAt));

	const perMetode = Object.keys(METODE_LABEL).map((m) => ({
		method: m,
		label: METODE_LABEL[m],
		total: rows.filter((r) => r.method === m).reduce((s, r) => s + r.amount, 0),
		count: rows.filter((r) => r.method === m).length
	}));
	const grandTotal = rows.reduce((s, r) => s + r.amount, 0);

	return {
		periode,
		mulai,
		akhir,
		dari: periode === 'kustom' ? (dari <= sampai ? dari : sampai) : dari,
		sampai: periode === 'kustom' ? (dari <= sampai ? sampai : dari) : sampai,
		rows,
		perMetode,
		grandTotal,
		count: rows.length
	};
};
