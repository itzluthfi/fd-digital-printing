/**
 * Export laporan — piutang (.xlsx) & omzet (.csv).
 * Guard: owner/admin.
 */
import { error } from '@sveltejs/kit';
import { desc, eq, sql } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import type { RequestHandler } from './$types';

import { db } from '#lib/server/db';
import { customers, orders, payments, receivables } from '#lib/server/db/schema';
import { METODE_LABEL } from '#lib/format';

function guard(locals: App.Locals) {
	const role = locals.user?.role;
	if (role !== 'owner' && role !== 'admin') throw error(403, 'Akses ditolak');
}

/** Escape satu sel CSV (separator `;`). */
function sel(v: unknown): string {
	const s = String(v ?? '');
	return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvFile(nama: string, header: string[], baris: unknown[][]): Response {
	const isi = '\uFEFF' + [header, ...baris].map((r) => r.map(sel).join(';')).join('\r\n');
	return new Response(isi, {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="${nama}"`
		}
	});
}

async function piutangExcelFile(nama: string, header: string[], baris: unknown[][]): Promise<Response> {
	const wb = new ExcelJS.Workbook();
	const ws = wb.addWorksheet('Laporan Piutang');

	const headerRow = ws.addRow(header);
	headerRow.height = 24;
	headerRow.eachCell((cell) => {
		cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
		cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
		cell.alignment = { vertical: 'middle', horizontal: 'center' };
		cell.border = {
			top: { style: 'thin', color: { argb: 'FF1E40AF' } },
			bottom: { style: 'thin', color: { argb: 'FF1E40AF' } },
			left: { style: 'thin', color: { argb: 'FF1E40AF' } },
			right: { style: 'thin', color: { argb: 'FF1E40AF' } }
		};
	});

	for (const r of baris) {
		const row = ws.addRow(r);
		row.eachCell((cell, colNumber) => {
			cell.border = {
				top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
				bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
				left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
				right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
			};
			cell.alignment = { vertical: 'middle', horizontal: colNumber >= 4 && colNumber <= 6 ? 'right' : 'left' };
			if (colNumber >= 4 && colNumber <= 6) {
				cell.numFmt = '#,##0';
			}
		});
	}

	ws.columns.forEach((col, i) => {
		let maxLen = header[i]?.length ?? 10;
		for (const r of baris) {
			const val = r[i] ?? '';
			const len = typeof val === 'number' ? val.toLocaleString('id-ID').length : String(val).length;
			if (len > maxLen) maxLen = len;
		}
		col.width = Math.max(10, maxLen + 4);
	});

	const buffer = await wb.xlsx.writeBuffer();
	return new Response(buffer, {
		headers: {
			'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
			'Content-Disposition': `attachment; filename="${nama}"`
		}
	});
}

function rangeStart(periode: string): string {
	const d = new Date();
	if (periode === 'mingguan') {
		const day = (d.getDay() + 6) % 7;
		d.setDate(d.getDate() - day);
		d.setHours(0, 0, 0, 0);
	} else if (periode === 'bulanan') {
		d.setDate(1);
		d.setHours(0, 0, 0, 0);
	} else {
		d.setHours(0, 0, 0, 0);
	}
	return d.toISOString();
}

export const GET: RequestHandler = async ({ locals, url }) => {
	guard(locals);
	const jenis = url.searchParams.get('jenis') ?? 'omzet';

	if (jenis === 'piutang') {
		const rows = await db
			.select({
				id: receivables.id,
				nama: customers.name,
				telepon: customers.phone,
				total: receivables.amount,
				dibayar: receivables.paidAmount,
				jatuhTempo: receivables.dueDate,
				status: receivables.status
			})
			.from(receivables)
			.leftJoin(customers, eq(receivables.customerId, customers.id))
			.orderBy(desc(receivables.id));
		return await piutangExcelFile(
			`piutang-${new Date().toISOString().slice(0, 10)}.xlsx`,
			['ID', 'Pelanggan', 'Telepon', 'Total', 'Dibayar', 'Sisa', 'Jatuh Tempo', 'Status'],
			rows.map((r) => [
				r.id,
				r.nama ?? '-',
				r.telepon ?? '-',
				r.total,
				r.dibayar,
				Math.max(0, r.total - r.dibayar),
				r.jatuhTempo.slice(0, 10),
				r.status === 'lunas' ? 'Lunas' : 'Belum lunas'
			])
		);
	}

	const dariParam = url.searchParams.get('dari')?.trim() ?? '';
	const sampaiParam = url.searchParams.get('sampai')?.trim() ?? '';
	const dateRe = /^\d{4}-\d{2}-\d{2}$/;
	const hasCustom = dateRe.test(dariParam) || dateRe.test(sampaiParam);

	const periode = ['harian', 'mingguan', 'bulanan'].includes(url.searchParams.get('periode') ?? '')
		? (url.searchParams.get('periode') as string)
		: 'harian';

	let whereClause;
	let fileTag = periode;
	if (hasCustom) {
		const d1 = dateRe.test(dariParam) ? dariParam : new Date().toISOString().slice(0, 10);
		const d2 = dateRe.test(sampaiParam) ? sampaiParam : d1;
		const [startStr, endStr] = d1 <= d2 ? [d1, d2] : [d2, d1];
		const startIso = new Date(`${startStr}T00:00:00`).toISOString();
		const endIso = new Date(`${endStr}T23:59:59.999`).toISOString();
		whereClause = sql`${payments.paidAt} >= ${startIso} and ${payments.paidAt} <= ${endIso}`;
		fileTag = `${startStr}-sd-${endStr}`;
	} else {
		whereClause = sql`${payments.paidAt} >= ${rangeStart(periode)}`;
	}

	const rows = await db
		.select({
			paidAt: payments.paidAt,
			kode: orders.code,
			nama: customers.name,
			deskripsi: orders.description,
			metode: payments.method,
			jumlah: payments.amount
		})
		.from(payments)
		.leftJoin(orders, eq(payments.orderId, orders.id))
		.leftJoin(customers, eq(orders.customerId, customers.id))
		.where(whereClause)
		.orderBy(desc(payments.paidAt));
	return csvFile(
		`omzet-${fileTag}-${new Date().toISOString().slice(0, 10)}.csv`,
		['Tanggal', 'Kode order', 'Pelanggan', 'Deskripsi', 'Metode', 'Jumlah'],
		rows.map((r) => [
			r.paidAt.slice(0, 16).replace('T', ' '),
			r.kode ?? '-',
			r.nama ?? '-',
			r.deskripsi ?? '-',
			METODE_LABEL[r.metode] ?? r.metode,
			r.jumlah
		])
	);
};
