import { eq } from 'drizzle-orm';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

import { STATUS_LABEL, STATUS_URUTAN } from '#lib/format';
import { db } from '#lib/server/db';
import { customers, orders, receivables } from '#lib/server/db/schema';
import { notifyCustomer } from '#lib/server/notify';
import { esc, notifyAdmins } from '#lib/server/bot/api';

const BOLEH = ['owner', 'admin', 'operator'];

export const load: PageServerLoad = async ({ locals }) => {
	const role = locals.user?.role ?? 'customer';
	if (!BOLEH.includes(role)) throw error(403, 'Akses ditolak');

	const rows = await db
		.select({
			id: orders.id,
			code: orders.code,
			description: orders.description,
			fileUrl: orders.fileUrl,
			status: orders.status,
			total: orders.total,
			createdAt: orders.createdAt,
			janjiSelesai: orders.janjiSelesai,
			customerName: customers.name,
			customerPhone: customers.phone,
			receivableAmount: receivables.amount,
			receivablePaid: receivables.paidAmount,
			receivableStatus: receivables.status
		})
		.from(orders)
		.leftJoin(customers, eq(orders.customerId, customers.id))
		.leftJoin(receivables, eq(orders.id, receivables.orderId));

	// Urut: antrean dulu (baru → diproses → selesai → diambil), terbaru di atas
	const hariIni = new Date().toISOString().slice(0, 10);
	const hariIniDate = new Date(hariIni).getTime();
	const denganSla = rows.map((r) => {
		const isTelat = Boolean(
			r.janjiSelesai &&
				r.janjiSelesai < hariIni &&
				r.status !== 'diambil' &&
				r.status !== 'batal' &&
				r.status !== 'kadaluarsa'
		);
		const isHariIni = Boolean(
			r.janjiSelesai &&
				r.janjiSelesai === hariIni &&
				r.status !== 'diambil' &&
				r.status !== 'batal' &&
				r.status !== 'kadaluarsa'
		);
		let sisaHari: number | null = null;
		if (r.janjiSelesai) {
			const targetDate = new Date(r.janjiSelesai).getTime();
			sisaHari = Math.round((targetDate - hariIniDate) / (1000 * 60 * 60 * 24));
		}

		// Status pelunasan
		const hasReceivable = Boolean(r.receivableAmount != null);
		const sisaTagihan = hasReceivable ? Math.max(0, (r.receivableAmount ?? 0) - (r.receivablePaid ?? 0)) : 0;
		const isLunas = !hasReceivable || sisaTagihan === 0 || r.receivableStatus === 'lunas';

		return {
			...r,
			telatJanji: isTelat,
			deadlineHariIni: isHariIni,
			sisaHari,
			isLunas,
			sisaTagihan
		};
	});

	denganSla.sort(
		(a, b) =>
			Number(b.telatJanji) - Number(a.telatJanji) ||
			Number(b.deadlineHariIni) - Number(a.deadlineHariIni) ||
			STATUS_URUTAN.indexOf(a.status) - STATUS_URUTAN.indexOf(b.status) ||
			b.createdAt.localeCompare(a.createdAt)
	);

	// Operator hanya mengerjakan antrean produksi yang sudah lunas
	const visibleOrders = role === 'operator' ? denganSla.filter((o) => o.isLunas) : denganSla;

	return { role, isOperator: role === 'operator', orders: visibleOrders };
};

export const actions: Actions = {
	/** Majukan status satu tahap: baru → diproses → selesai → diambil. */
	ubahStatus: async ({ request, locals }) => {
		const role = locals.user?.role;
		if (!role || !BOLEH.includes(role)) return fail(403, { message: 'Akses ditolak.' });

		const data = await request.formData();
		const id = Number(data.get('orderId'));
		const status = String(data.get('status') ?? '').trim();
		const janjiSelesai = String(data.get('janjiSelesai') ?? '').trim();

		const VALID = ['baru', 'sedang_diproses', 'siap_diambil', 'selesai', 'dibatalkan'];
		if (!id || !VALID.includes(status)) {
			return fail(400, { message: 'Data status tidak valid.' });
		}

		const updateFields: Record<string, unknown> = { status };
		if (janjiSelesai) {
			updateFields.janjiSelesai = janjiSelesai;
		}
		await db.update(orders).set(updateFields).where(eq(orders.id, id));
		return { success: true, message: 'Status pesanan berhasil diperbarui.' };
	},

	lanjut: async ({ request, locals }) => {
		const role = locals.user?.role;
		if (!role || !BOLEH.includes(role)) return fail(403, { message: 'Akses ditolak.' });

		const data = await request.formData();
		const id = Number(data.get('orderId'));
		if (!id) return fail(400, { message: 'Order tidak valid.' });

		const cur = await db
			.select({
				id: orders.id,
				code: orders.code,
				status: orders.status,
				description: orders.description,
				customerName: customers.name,
				customerPhone: customers.phone,
				customerEmail: customers.email,
				customerTelegramChatId: customers.telegramChatId
			})
			.from(orders)
			.leftJoin(customers, eq(orders.customerId, customers.id))
			.where(eq(orders.id, id))
			.get();
		if (!cur) return fail(404, { message: 'Order tidak ditemukan.' });

		const idx = STATUS_URUTAN.indexOf(cur.status);
		if (idx < 0 || idx >= STATUS_URUTAN.length - 1)
			return fail(400, { message: 'Order sudah di tahap akhir.' });
		const next = STATUS_URUTAN[idx + 1] as (typeof STATUS_URUTAN)[number];

		await db.update(orders).set({ status: next }).where(eq(orders.id, id));

		// Status menjadi 'selesai' → kabari pelanggan (satu pintu: Telegram/WA/email)
		if (next === 'selesai' && cur.customerName) {
			await notifyCustomer(
				{
					name: cur.customerName,
					phone: cur.customerPhone,
					email: cur.customerEmail,
					telegramChatId: cur.customerTelegramChatId
				},
				{
					title: 'Cetakan selesai',
					text: `Halo ${cur.customerName}, pesanan '${cur.description}' sudah SELESAI dan siap diambil di FD Digital Printing. Terima kasih.`
				},
				{ orderId: id }
			);
		}

		// Push ke admin: status order berubah
		notifyAdmins(
			`<b>Order #${id} → ${STATUS_LABEL[next]}</b>\n${esc(cur.description)} — ${esc(cur.customerName ?? '-')}`
		).catch(() => {});

		return { ok: true, orderId: id, status: next, label: STATUS_LABEL[next] };
	},

	/** Update status massal untuk banyak order sekaligus. */
	bulkLanjut: async ({ request, locals }) => {
		const role = locals.user?.role;
		if (!role || !BOLEH.includes(role)) return fail(403, { message: 'Akses ditolak.' });

		const data = await request.formData();
		const orderIdsRaw = String(data.get('orderIds') ?? '');
		const targetStatus = String(data.get('targetStatus') ?? '').trim();
		const ids = orderIdsRaw.split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0);
		if (ids.length === 0) return fail(400, { message: 'Pilih minimal satu order.' });

		let updatedCount = 0;
		for (const id of ids) {
			const cur = await db.select().from(orders).where(eq(orders.id, id)).get();
			if (!cur) continue;

			let next: any = targetStatus;
			if (!next) {
				const idx = STATUS_URUTAN.indexOf(cur.status);
				if (idx >= 0 && idx < STATUS_URUTAN.length - 1) {
					next = STATUS_URUTAN[idx + 1];
				}
			}

			if (next && STATUS_URUTAN.includes(next)) {
				await db.update(orders).set({ status: next }).where(eq(orders.id, id));
				updatedCount++;
			}
		}

		return { ok: true, count: updatedCount };
	},

	/** Kirim ulang notifikasi "cetakan selesai" ke pelanggan (hanya untuk order selesai/diambil). */
	kirimUlang: async ({ request, locals }) => {
		const role = locals.user?.role;
		if (!role || !BOLEH.includes(role)) return fail(403, { message: 'Akses ditolak.' });

		const data = await request.formData();
		const id = Number(data.get('orderId'));
		if (!id) return fail(400, { message: 'Order tidak valid.' });

		const cur = await db
			.select({
				id: orders.id,
				code: orders.code,
				status: orders.status,
				description: orders.description,
				customerName: customers.name,
				customerPhone: customers.phone,
				customerEmail: customers.email,
				customerTelegramChatId: customers.telegramChatId
			})
			.from(orders)
			.leftJoin(customers, eq(orders.customerId, customers.id))
			.where(eq(orders.id, id))
			.get();
		if (!cur) return fail(404, { message: 'Order tidak ditemukan.' });
		if (cur.status !== 'selesai' && cur.status !== 'diambil')
			return fail(400, { message: 'Hanya order yang sudah selesai yang bisa dikirimi notifikasi ulang.' });
		if (!cur.customerName) return fail(400, { message: 'Order ini tidak punya data pelanggan.' });

		const hasil = await notifyCustomer(
			{
				name: cur.customerName,
				phone: cur.customerPhone,
				email: cur.customerEmail,
				telegramChatId: cur.customerTelegramChatId
			},
			{
				title: 'Cetakan selesai',
				text: `Halo ${cur.customerName}, pesanan '${cur.description}' sudah SELESAI dan siap diambil di FD Digital Printing. Terima kasih.`
			},
			{ orderId: id }
		);

		const terkirim = Object.values(hasil).filter(Boolean).length;
		if (terkirim === 0)
			return fail(400, {
				message: 'Tidak ada channel yang berhasil mengirim. Cek halaman Notifikasi untuk detailnya.'
			});
		return { ok: true, orderId: id, terkirim };
	},

	/** Ubah janji selesai pengerjaan (owner/admin/operator). */
	janji: async ({ request, locals }) => {
		const role = locals.user?.role;
		if (!role || !BOLEH.includes(role)) return fail(403, { message: 'Akses ditolak.' });

		const data = await request.formData();
		const id = Number(data.get('orderId'));
		const janji = String(data.get('janjiSelesai') ?? '').trim();
		if (!id) return fail(400, { message: 'Order tidak valid.' });
		if (janji && !/^\d{4}-\d{2}-\d{2}$/.test(janji))
			return fail(400, { message: 'Format tanggal tidak valid.' });

		await db
			.update(orders)
			.set({ janjiSelesai: janji || null })
			.where(eq(orders.id, id));
		return { ok: true };
	},

	/** Catat kendala produksi pada pesanan (owner/admin/operator). */
	kendala: async ({ request, locals }) => {
		const role = locals.user?.role;
		if (!role || !BOLEH.includes(role)) return fail(403, { message: 'Akses ditolak.' });

		const data = await request.formData();
		const id = Number(data.get('orderId'));
		const catatan = String(data.get('kendala') ?? '').trim().slice(0, 300);
		if (!id) return fail(400, { message: 'Order tidak valid.' });
		if (!catatan) return fail(400, { message: 'Tuliskan kendala produksi terlebih dahulu.' });

		const cur = await db
			.select({
				id: orders.id,
				code: orders.code,
				description: orders.description,
				customerName: customers.name
			})
			.from(orders)
			.leftJoin(customers, eq(orders.customerId, customers.id))
			.where(eq(orders.id, id))
			.get();
		if (!cur) return fail(404, { message: 'Order tidak ditemukan.' });

		const updatedDesc = `${cur.description} [KENDALA: ${catatan}]`;
		await db.update(orders).set({ description: updatedDesc }).where(eq(orders.id, id));

		notifyAdmins(
			`<b>⚠️ Kendala Produksi Order ${esc(cur.code ?? `#${id}`)}</b>\nPelanggan: ${esc(cur.customerName ?? '-')}\nKendala: ${esc(catatan)}`
		).catch(() => {});

		return { ok: true, orderId: id };
	}
};
