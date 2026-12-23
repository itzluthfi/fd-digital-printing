<script lang="ts">
	import { page } from '$app/state';
	import {
		ArrowLeft,
		CheckCircle2,
		CreditCard,
		FileText,
		Flag,
		IdCard,
		Image as ImageIcon,
		Info,
		Newspaper,
		Plus,
		Printer,
		QrCode,
		ShieldCheck,
		ShoppingCart,
		Store,
		Trash2,
		Wallet,
		Search,
		ChevronDown,
		X
	} from 'lucide-svelte';
	import { toast } from 'svelte-sonner';
	import WhatsappIcon from '#lib/components/WhatsappIcon.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type CartItem = {
		name: string;
		unit: string;
		price: number;
		panjang?: number;
		lebar?: number;
		qty: number;
		subtotal: number;
	};

	let cart = $state<CartItem[]>([]);
	let selectedItemId = $state<number>(data.items[0]?.id ?? 0);
	let produkOpen = $state(false);
	let produkSearch = $state('');
	const selectedItemObj = $derived(data.items.find((i) => i.id === selectedItemId));
	const filteredProduk = $derived(
		produkSearch.trim()
			? data.items.filter((i) => i.name.toLowerCase().includes(produkSearch.trim().toLowerCase()))
			: data.items
	);
	let panjang = $state<number>(1);
	let lebar = $state<number>(1);
	let qty = $state<number>(1);

	// Customer Form state
	let nama = $state('');
	let telepon = $state('');
	let email = $state('');
	let fileUrl = $state('');
	let notes = $state('');
	let paymentMethod = $state<'qris' | 'transfer' | 'cash'>('qris');
	let isSubmitting = $state(false);

	const rupiah = (n: number) =>
		'Rp ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

	const currentItem = $derived(data.items.find((i) => i.id === selectedItemId) ?? data.items[0]);
	const isMeter = $derived(currentItem?.unit === 'meter');

	const calculatedItemSubtotal = $derived.by(() => {
		if (!currentItem) return 0;
		if (isMeter) {
			const p = Math.max(0.1, Number(panjang) || 1);
			const l = Math.max(0.1, Number(lebar) || 1);
			const q = Math.max(1, Number(qty) || 1);
			return Math.round(p * l * currentItem.price * q);
		} else {
			const q = Math.max(1, Number(qty) || 1);
			return Math.round(currentItem.price * q);
		}
	});

	const grandTotal = $derived(cart.reduce((sum, item) => sum + item.subtotal, 0));

	function tambahKeCart() {
		if (!currentItem) return;
		const p = isMeter ? Math.max(0.1, Number(panjang) || 1) : undefined;
		const l = isMeter ? Math.max(0.1, Number(lebar) || 1) : undefined;
		const q = Math.max(1, Number(qty) || 1);

		cart.push({
			name: currentItem.name,
			unit: currentItem.unit,
			price: currentItem.price,
			panjang: p,
			lebar: l,
			qty: q,
			subtotal: calculatedItemSubtotal
		});

		// Reset qty
		qty = 1;
	}

	function hapusDariCart(index: number) {
		cart = cart.filter((_, i) => i !== index);
	}

	// Pre-select if URL has parameter ?produk=... dan auto-fill data pemesan
	$effect(() => {
		const sp = page.url.searchParams;
		const produkParam = sp.get('produk');
		const pParam = sp.get('panjang');
		const lParam = sp.get('lebar');
		const qParam = sp.get('qty');
		const nParam = sp.get('nama');
		const tParam = sp.get('telepon');
		const notesParam = sp.get('notes');
		const autoAdd = sp.get('auto_add');

		if (produkParam) {
			const found = data.items.find((i) => i.name.toLowerCase().includes(produkParam.toLowerCase()));
			if (found) {
				selectedItemId = found.id;
			}
		}
		if (pParam && !isNaN(parseFloat(pParam))) {
			panjang = Math.max(0.1, parseFloat(pParam));
		}
		if (lParam && !isNaN(parseFloat(lParam))) {
			lebar = Math.max(0.1, parseFloat(lParam));
		}
		if (qParam && !isNaN(parseInt(qParam))) {
			qty = Math.max(1, parseInt(qParam));
		}
		if (nParam) {
			nama = nParam;
		}
		if (tParam) {
			telepon = tParam;
		}
		if (notesParam) {
			notes = notesParam;
		}

		if (autoAdd === '1' && cart.length === 0 && currentItem) {
			tambahKeCart();
		}
	});

	let namaInput = $state<HTMLInputElement | null>(null);
	let teleponInput = $state<HTMLInputElement | null>(null);

	function validasiFormPesan(): boolean {
		if (cart.length === 0) {
			toast.error('Keranjang pesanan masih kosong.');
			if (typeof window !== 'undefined') {
				window.dispatchEvent(
					new CustomEvent('dipi:form-invalid', {
						detail: { field: 'cart' }
					})
				);
			}
			return false;
		}
		if (!nama.trim()) {
			toast.error('Silakan isi Nama Lengkap terlebih dahulu.');
			namaInput?.focus();
			if (typeof window !== 'undefined') {
				window.dispatchEvent(
					new CustomEvent('dipi:form-invalid', {
						detail: { field: 'nama' }
					})
				);
			}
			return false;
		}
		if (!telepon.trim() || telepon.trim().length < 8) {
			toast.error('Silakan isi Nomor WhatsApp aktif yang valid.');
			teleponInput?.focus();
			if (typeof window !== 'undefined') {
				window.dispatchEvent(
					new CustomEvent('dipi:form-invalid', {
						detail: { field: 'telepon' }
					})
				);
			}
			return false;
		}
		return true;
	}
</script>

<svelte:head>
	<title>Order Cetak Online — FD Digital Printing</title>
	<meta name="description" content="Pesan spanduk, stiker, brosur online cepat dan transparan di FD Digital Printing." />
</svelte:head>

<div class="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 antialiased transition-colors">
	<!-- Navbar Checkout -->
	<header class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 dark:bg-slate-900/95 dark:border-slate-800 backdrop-blur-md">
		<div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
			<a href="/" class="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition text-xs sm:text-sm font-semibold">
				<ArrowLeft class="h-4 w-4 shrink-0" />
				<span class="hidden sm:inline">Kembali ke Beranda</span>
				<span class="sm:hidden">Beranda</span>
			</a>

			<div class="flex items-center gap-2">
				<img src="/logo.png" alt="Logo" class="h-8 w-8 rounded-lg object-contain bg-white shadow-2xs" />
				<span class="font-bold text-sm sm:text-base text-slate-900 dark:text-white">Checkout Online</span>
			</div>

			<ThemeToggle class="h-8 w-8" />
		</div>
	</header>

	<main class="mx-auto max-w-5xl px-4 py-6 sm:py-10 pb-24 md:pb-10">
		<div class="mb-6 sm:mb-8 text-center sm:text-left">
			<span class="text-xs font-bold uppercase tracking-wider text-[#00aeef]">Formulir Pemesanan</span>
			<h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">Pesan Cetak Online</h1>
			<p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
				Pilih spesifikasi produk, lampirkan materi desain, dan selesaikan pembayaran dengan praktis.
			</p>
		</div>

		<!-- Banner Persyaratan File dan Data Pemesanan (Standar Mitra) -->
		<div class="mb-6 rounded-2xl border border-blue-200/90 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-4 sm:p-5 shadow-2xs">
			<div class="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-2.5">
				<ShieldCheck class="h-4 w-4" />
				<span>Persyaratan File & Data Pemesanan</span>
			</div>
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
				<div class="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-blue-100 dark:border-blue-900/40">
					<span class="font-bold text-slate-900 dark:text-white block mb-0.5">1. Format File</span>
					<span class="text-slate-600 dark:text-slate-300">Wajib <strong>PDF, JPG, atau TIFF</strong>.</span>
				</div>
				<div class="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-blue-100 dark:border-blue-900/40">
					<span class="font-bold text-slate-900 dark:text-white block mb-0.5">2. Resolusi File</span>
					<span class="text-slate-600 dark:text-slate-300">Minimal <strong>&gt;150 PPI</strong> agar tajam.</span>
				</div>
				<div class="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-blue-100 dark:border-blue-900/40">
					<span class="font-bold text-slate-900 dark:text-white block mb-0.5">3. Ukuran Cetak</span>
					<span class="text-slate-600 dark:text-slate-300">Ukuran dalam <strong>cm atau meter</strong>.</span>
				</div>
				<div class="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-blue-100 dark:border-blue-900/40">
					<span class="font-bold text-slate-900 dark:text-white block mb-0.5">4. Jenis Finishing</span>
					<span class="text-slate-600 dark:text-slate-300">Keterangan <strong>laminasi, mata ayam, lipat</strong>.</span>
				</div>
				<div class="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-blue-100 dark:border-blue-900/40">
					<span class="font-bold text-slate-900 dark:text-white block mb-0.5">5. Jumlah Cetak</span>
					<span class="text-slate-600 dark:text-slate-300">Kuantitas cetak yang dipesan.</span>
				</div>
			</div>
		</div>

		<form
			method="POST"
			action="?/checkout"
			onsubmit={(e) => {
				if (!validasiFormPesan()) {
					e.preventDefault();
					return;
				}
				isSubmitting = true;
			}}
			class="grid gap-8 lg:grid-cols-12"
		>
			<input type="hidden" name="cartItems" value={JSON.stringify(cart)} />

			<!-- KOLOM KIRI: PILIH PRODUK & DATA DIRI (7 Cols) -->
			<div class="space-y-6 lg:col-span-7">
				<!-- Step 1: Pilih Produk & Spesifikasi -->
				<div class="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs dark:bg-slate-900 dark:border-slate-800">
					<div class="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base border-b border-slate-100 dark:border-slate-800 pb-3">
						<span class="flex h-6 w-6 items-center justify-center rounded-full bg-[#00aeef] text-white text-xs font-black">1</span>
						<span>Pilih Produk & Spesifikasi</span>
					</div>

					<div class="mt-4 space-y-4">
						<div>
							<label for="produk-select" class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">Jenis Layanan Cetak</label>
							<div class="relative w-full">
								<button
									id="produk-select"
									type="button"
									onclick={() => (produkOpen = !produkOpen)}
									class="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-left text-sm font-medium text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
								>
									<span class="truncate">
										{selectedItemObj ? `${selectedItemObj.name} — ${rupiah(selectedItemObj.price)} / ${selectedItemObj.unit}` : 'Pilih layanan cetak'}
									</span>
									<ChevronDown class="h-4 w-4 shrink-0 text-slate-400 transition-transform {produkOpen ? 'rotate-180' : ''}" />
								</button>

								{#if produkOpen}
									<div class="fixed inset-0 z-40" onclick={() => (produkOpen = false)} aria-hidden="true"></div>
									<div class="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
										<div class="flex items-center gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
											<Search class="h-4 w-4 shrink-0 text-slate-400" />
											<input
												type="text"
												bind:value={produkSearch}
												placeholder="Cari layanan cetak..."
												class="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
											/>
											{#if produkSearch}
												<button type="button" onclick={() => (produkSearch = '')} class="text-slate-400 hover:text-slate-600 cursor-pointer">
													<X class="h-3.5 w-3.5" />
												</button>
											{/if}
										</div>
										<div class="max-h-60 overflow-y-auto py-1">
											{#each filteredProduk as item (item.id)}
												<button
													type="button"
													onclick={() => { selectedItemId = item.id; produkOpen = false; produkSearch = ''; }}
													class="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm transition hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer {selectedItemId === item.id ? 'bg-sky-50 font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' : 'text-slate-700 dark:text-slate-200'}"
												>
													<span class="truncate">{item.name}</span>
													<span class="shrink-0 text-xs text-slate-500 dark:text-slate-400">{rupiah(item.price)} / {item.unit}</span>
												</button>
											{:else}
												<p class="px-3 py-3 text-center text-xs text-slate-400">Layanan tidak ditemukan</p>
											{/each}
										</div>
									</div>
								{/if}
							</div>
						</div>

						{#if isMeter}
							<div class="grid grid-cols-2 gap-3">
								<div>
									<div class="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
										<span>Panjang</span>
										<span class="text-blue-600 font-bold">{Math.round(panjang * 100)} cm</span>
									</div>
									<div class="relative">
										<input
											id="panjang-input"
											type="number"
											step="0.1"
											min="0.1"
											bind:value={panjang}
											class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 pr-8 text-sm text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white font-bold"
										/>
										<span class="absolute right-3 top-2 text-xs font-semibold text-slate-400 pointer-events-none">m</span>
									</div>
								</div>
								<div>
									<div class="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
										<span>Lebar</span>
										<span class="text-blue-600 font-bold">{Math.round(lebar * 100)} cm</span>
									</div>
									<div class="relative">
										<input
											id="lebar-input"
											type="number"
											step="0.1"
											min="0.1"
											bind:value={lebar}
											class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 pr-8 text-sm text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white font-bold"
										/>
										<span class="absolute right-3 top-2 text-xs font-semibold text-slate-400 pointer-events-none">m</span>
									</div>
								</div>
							</div>
						{/if}

						<div class="grid grid-cols-2 gap-3 items-end">
							<div>
								<label for="qty-input" class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
									Jumlah ({isMeter ? 'pcs banner' : currentItem?.unit ?? 'pcs'})
								</label>
								<input
									id="qty-input"
									type="number"
									min="1"
									bind:value={qty}
									class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
								/>
							</div>

							<div>
								<div class="text-[11px] text-slate-500 mb-1">Subtotal Item:</div>
								<div class="text-sm sm:text-base font-bold text-brand-900 dark:text-[#00aeef]">
									{rupiah(calculatedItemSubtotal)}
								</div>
							</div>
						</div>

						<button
							type="button"
							onclick={tambahKeCart}
							class="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-[#00aeef] py-2.5 px-4 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 dark:hover:bg-[#0092c9] transition active:scale-98 shadow-xs cursor-pointer"
						>
							<Plus class="h-4 w-4" />
							<span>Tambahkan ke Daftar Pesanan</span>
						</button>
					</div>
				</div>

				<!-- Step 2: Data Pemesan & File Desain -->
				<div class="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs dark:bg-slate-900 dark:border-slate-800">
					<div class="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base border-b border-slate-100 dark:border-slate-800 pb-3">
						<span class="flex h-6 w-6 items-center justify-center rounded-full bg-[#00aeef] text-white text-xs font-black">2</span>
						<span>Data Pemesan & File Desain</span>
					</div>

					<div class="mt-4 space-y-4">
						<div class="grid sm:grid-cols-2 gap-3">
							<div>
								<label for="nama-pemesan" class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Nama Lengkap *</label>
								<input
									bind:this={namaInput}
									id="nama-pemesan"
									name="nama"
									type="text"
									required
									placeholder="Contoh: Budi Santoso"
									bind:value={nama}
									onfocus={() => {
										if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('dipi:form-focus'));
									}}
									class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
								/>
							</div>

							<div>
								<label for="telepon-pemesan" class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Nomor WhatsApp Aktif *</label>
								<input
									bind:this={teleponInput}
									id="telepon-pemesan"
									name="telepon"
									type="tel"
									required
									placeholder="Contoh: 08123456789"
									bind:value={telepon}
									onfocus={() => {
										if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('dipi:form-focus'));
									}}
									class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
								/>
							</div>
						</div>

						<div>
							<label for="fileurl-pemesan" class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
								Link File Desain (Google Drive / WeTransfer / Dropbox)
							</label>
							<input
								id="fileurl-pemesan"
								name="fileUrl"
								type="url"
								placeholder="https://drive.google.com/... atau wetransfer.com/..."
								bind:value={fileUrl}
								class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
							/>
							<p class="mt-1 text-[11px] text-slate-500 leading-relaxed">
								*Format wajib: <strong>PDF, JPEG/JPG, atau TIFF</strong> dengan resolusi minimal <strong>&gt;150 PPI</strong>. Pastikan link diset publik ("Siapa saja yang memiliki link"). Belum punya file? Kosongkan saja, tim kami siap bantu via WA.
							</p>
						</div>

						<div>
							<label for="notes-pemesan" class="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
								Keterangan Jenis Finishing & Catatan Khusus
							</label>
							<textarea
								id="notes-pemesan"
								name="notes"
								rows="2"
								placeholder="Sertakan jenis finishing: laminasi (doff/glossy), mata ayam (ring lubang), lipat keliling/kolong pipa, potong pas gambar..."
								bind:value={notes}
								class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm text-slate-900 focus:border-[#00aeef] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
							></textarea>
							<p class="mt-1 text-[11px] text-slate-400">
								Cantumkan jenis finishing yang dibutuhkan agar pesanan langsung diproses sesuai spesifikasi.
							</p>
						</div>
					</div>
				</div>

				<!-- Step 3: Pilihan Pembayaran -->
				<div class="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs dark:bg-slate-900 dark:border-slate-800">
					<div class="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base border-b border-slate-100 dark:border-slate-800 pb-3">
						<span class="flex h-6 w-6 items-center justify-center rounded-full bg-[#00aeef] text-white text-xs font-black">3</span>
						<span>Metode Pembayaran</span>
					</div>

					<div class="mt-4 grid gap-3 sm:grid-cols-3">
						<label
							class="flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition {paymentMethod === 'qris'
								? 'border-[#00aeef] bg-[#00aeef]/10 text-slate-900 dark:text-white'
								: 'border-slate-200 bg-slate-50/50 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'}"
						>
							<div class="flex items-center justify-between">
								<QrCode class="h-5 w-5 text-[#00aeef]" />
								<input type="radio" name="paymentMethod" value="qris" bind:group={paymentMethod} class="accent-[#00aeef]" />
							</div>
							<div class="mt-3">
								<div class="text-xs font-bold">QRIS Instan</div>
								<div class="text-[11px] text-slate-500 dark:text-slate-400">Scan via e-wallet/BCA</div>
							</div>
						</label>

						<label
							class="flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition {paymentMethod === 'transfer'
								? 'border-[#00aeef] bg-[#00aeef]/10 text-slate-900 dark:text-white'
								: 'border-slate-200 bg-slate-50/50 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'}"
						>
							<div class="flex items-center justify-between">
								<CreditCard class="h-5 w-5 text-indigo-500" />
								<input type="radio" name="paymentMethod" value="transfer" bind:group={paymentMethod} class="accent-[#00aeef]" />
							</div>
							<div class="mt-3">
								<div class="text-xs font-bold">Transfer Bank</div>
								<div class="text-[11px] text-slate-500 dark:text-slate-400">BCA / Mandiri / BRI</div>
							</div>
						</label>

						<label
							class="flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition {paymentMethod === 'cash'
								? 'border-[#00aeef] bg-[#00aeef]/10 text-slate-900 dark:text-white'
								: 'border-slate-200 bg-slate-50/50 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'}"
						>
							<div class="flex items-center justify-between">
								<Store class="h-5 w-5 text-emerald-500" />
								<input type="radio" name="paymentMethod" value="cash" bind:group={paymentMethod} class="accent-[#00aeef]" />
							</div>
							<div class="mt-3">
								<div class="text-xs font-bold">Bayar di Toko</div>
								<div class="text-[11px] text-slate-500 dark:text-slate-400">COD saat ambil pesanan</div>
							</div>
						</label>
					</div>
				</div>
			</div>

			<!-- KOLOM KANAN: RINGKASAN ORDER & SUBMIT (5 Cols) -->
			<div class="space-y-6 lg:col-span-5">
				<div class="sticky top-20 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs dark:bg-slate-900 dark:border-slate-800">
					<div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
						<div class="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-base">
							<ShoppingCart class="h-4 w-4 text-[#00aeef]" />
							<span>Daftar Pesanan ({cart.length})</span>
						</div>
					</div>

					<!-- Item List -->
					<div class="mt-4 space-y-3 max-h-72 overflow-y-auto pr-1">
						{#if cart.length === 0}
							<div class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-800">
								Belum ada produk yang ditambahkan. Pilih produk di langkah 1 dan klik "Tambahkan".
							</div>
						{:else}
							{#each cart as item, idx}
								<div class="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
									<div class="min-w-0 flex-1">
										<p class="font-bold text-slate-900 dark:text-white truncate">{item.name}</p>
										<p class="text-[11px] text-slate-500 dark:text-slate-400">
											{#if item.unit === 'meter' && item.panjang && item.lebar}
												Ukuran {item.panjang}x{item.lebar}m · Qty: {item.qty}
											{:else}
												Qty: {item.qty} {item.unit}
											{/if}
										</p>
										<p class="font-semibold text-slate-800 dark:text-slate-200 mt-1">
											{rupiah(item.subtotal)}
										</p>
									</div>
									<button
										type="button"
										onclick={() => hapusDariCart(idx)}
										class="p-1 text-slate-400 hover:text-red-500 transition"
										title="Hapus item"
									>
										<Trash2 class="h-3.5 w-3.5" />
									</button>
								</div>
							{/each}
						{/if}
					</div>

					<!-- Pricing Calculation -->
					<div class="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2 text-xs">
						<div class="flex justify-between text-slate-500">
							<span>Subtotal Cetak</span>
							<span class="font-medium text-slate-800 dark:text-slate-200">{rupiah(grandTotal)}</span>
						</div>
						<div class="flex justify-between text-slate-500">
							<span>Biaya Admin Web</span>
							<span class="font-semibold text-emerald-600">Gratis (Rp 0)</span>
						</div>
						<div class="flex justify-between text-base font-extrabold text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
							<span>Total Bayar</span>
							<span class="text-[#00aeef]">{rupiah(grandTotal)}</span>
						</div>
					</div>

					<!-- Submit Button -->
					<div class="mt-6">
						<button
							type="submit"
							disabled={cart.length === 0 || isSubmitting}
							class="w-full flex items-center justify-center gap-2 rounded-xl bg-[#00aeef] py-3.5 px-4 text-sm font-bold text-white shadow-md shadow-[#00aeef]/25 hover:bg-[#0092c9] transition active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
						>
							{#if isSubmitting}
								<span>Memproses Pesanan...</span>
							{:else}
								<CheckCircle2 class="h-4 w-4" />
								<span>Kirim Pesanan Sekarang</span>
							{/if}
						</button>

						<p class="mt-3 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
							<ShieldCheck class="h-3.5 w-3.5 text-emerald-500" />
							<span>Pesanan langsung tercatat resmi di antrean produksi FD</span>
						</p>
					</div>
				</div>
			</div>
		</form>
	</main>
</div>
