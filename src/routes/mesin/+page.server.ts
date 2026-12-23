import { fail } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db';
import { machines } from '#lib/server/db/schema';
import { COMPANY_INFO } from '#lib/data/company';

const KATEGORI_LABEL: Record<string, string> = {
	'large-format': 'Large Format',
	'digital-press': 'Digital Press',
	'offset': 'Offset Printing',
	'finishing': 'Finishing'
};

function canManage(locals: App.Locals): boolean {
	return locals.user?.role === 'owner' || locals.user?.role === 'admin';
}

export const load: PageServerLoad = async ({ locals }) => {
	const dbMachines = await db
		.select()
		.from(machines)
		.where(eq(machines.isActive, true))
		.orderBy(asc(machines.sortOrder), asc(machines.nama));

	const daftarMesin = dbMachines.map((m) => ({
		...m,
		dbId: m.id,
		id: m.slug
	}));

	return {
		daftarMesin,
		company: COMPANY_INFO,
		user: locals.user
	};
};

export const actions: Actions = {
	tambah: async ({ request, locals }) => {
		if (!canManage(locals)) return fail(403, { message: 'Akses ditolak' });
		const fd = await request.formData();
		const nama = String(fd.get('nama') ?? '').trim();
		const kategori = String(fd.get('kategori') ?? 'large-format').trim();
		const tagline = String(fd.get('tagline') ?? '').trim();
		const statusOperasional = String(fd.get('statusOperasional') ?? 'Aktif Beroperasi').trim();
		const fungsiKegunaan = String(fd.get('fungsiKegunaan') ?? '').trim();
		const foto = String(fd.get('foto') ?? '').trim() || '/images/mesin-default.jpg';

		if (!nama || !tagline || !fungsiKegunaan) {
			return fail(400, { message: 'Nama, tagline, dan fungsi kegunaan wajib diisi.' });
		}

		const slug =
			nama
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/(^-|-$)/g, '') +
			'-' +
			Date.now().toString(36).slice(-4);

		await db.insert(machines).values({
			slug,
			nama,
			kategori,
			kategoriLabel: KATEGORI_LABEL[kategori] ?? kategori,
			tagline,
			foto,
			statusOperasional,
			fungsiKegunaan,
			jenisPekerjaan: [],
			produkDihasilkan: [],
			bahanDiproses: [],
			spesifikasi: [],
			contohHasilCetak: [],
			keunggulanUtama: [],
			sortOrder: 99,
			isActive: true
		});

		return { success: true, message: `Mesin "${nama}" berhasil ditambahkan.` };
	},

	edit: async ({ request, locals }) => {
		if (!canManage(locals)) return fail(403, { message: 'Akses ditolak' });
		const fd = await request.formData();
		const dbId = Number(fd.get('dbId'));
		const nama = String(fd.get('nama') ?? '').trim();
		const kategori = String(fd.get('kategori') ?? 'large-format').trim();
		const tagline = String(fd.get('tagline') ?? '').trim();
		const statusOperasional = String(fd.get('statusOperasional') ?? 'Aktif Beroperasi').trim();
		const fungsiKegunaan = String(fd.get('fungsiKegunaan') ?? '').trim();

		if (!dbId || !nama || !tagline || !fungsiKegunaan) {
			return fail(400, { message: 'Data mesin tidak lengkap.' });
		}

		await db
			.update(machines)
			.set({
				nama,
				kategori,
				kategoriLabel: KATEGORI_LABEL[kategori] ?? kategori,
				tagline,
				statusOperasional,
				fungsiKegunaan
			})
			.where(eq(machines.id, dbId));

		return { success: true, message: `Mesin "${nama}" berhasil diperbarui.` };
	},

	hapus: async ({ request, locals }) => {
		if (!canManage(locals)) return fail(403, { message: 'Akses ditolak' });
		const fd = await request.formData();
		const dbId = Number(fd.get('dbId'));
		if (!dbId) return fail(400, { message: 'ID mesin tidak valid.' });

		await db.update(machines).set({ isActive: false }).where(eq(machines.id, dbId));
		return { success: true, message: 'Mesin berhasil dihapus.' };
	}
};
