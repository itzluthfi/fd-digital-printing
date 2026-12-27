<script lang="ts">
	import {
		ArrowLeft,
		ArrowRight,
		ChevronLeft,
		ChevronRight,
		Clock,
		Cpu,
		Layers,
		LogIn,
		PackageCheck,
		Search,
		ShoppingBag,
		ShoppingCart,
		Sparkles,
		User,
		Wallet,
		Zap
	} from 'lucide-svelte';
	import WhatsappIcon from '#lib/components/WhatsappIcon.svelte';
	import TelegramIcon from '#lib/components/TelegramIcon.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import GuestOrderModal from '#lib/components/GuestOrderModal.svelte';
	import { getProductImageUrl, isConsultationProduct } from '#lib/products';
	import { rupiah } from '#lib/format';
	import { cart } from '#lib/cart.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selectedCategory = $state('Semua');
	let searchQuery = $state('');
	let guestHistoryOpen = $state(false);

	const categories = $derived([
		'Semua',
		...Array.from(new Set(data.items.map((i) => i.category).filter((c): c is string => Boolean(c))))
	]);

	const filteredItems = $derived(
		data.items.filter((i) => {
			const matchCategory = selectedCategory === 'Semua' || i.category === selectedCategory;
			const q = searchQuery.toLowerCase().trim();
			if (!q) return matchCategory;
			return matchCategory && i.name.toLowerCase().includes(q);
		})
	);

	const isShelfMode = $derived(selectedCategory === 'Semua' && !searchQuery.trim());

	const groupedByCategory = $derived.by(() => {
		const map = new Map<string, typeof data.items>();
		for (const item of data.items) {
			const cat = item.category || 'Lainnya';
			const list = map.get(cat) ?? [];
			list.push(item);
			map.set(cat, list);
		}
		return Array.from(map.entries()).map(([category, items]) => ({ category, items }));
	});

	let shelfEls = $state<Record<string, HTMLDivElement | null>>({});

	function scrollShelf(category: string, dir: 'left' | 'right') {
		const el = shelfEls[category];
		if (!el) return;
		const offset = dir === 'left' ? -460 : 460;
		el.scrollBy({ left: offset, behavior: 'smooth' });
	}

	const SATUAN_SINGKAT: Record<string, string> = {
		meter: '/m²',
		pcs: '/pcs',
		lembar: '/lbr',
		paket: '/paket',
		set: '/set',
		box: '/box'
	};

	const waLink = (pesan: string) =>
		`https://wa.me/${data.company.whatsapp}?text=${encodeURIComponent(pesan)}`;
	const WA_UMUM = waLink('Halo FD Digital Printing, saya mau tanya-tanya produk di e-commerce.');
</script>

<svelte:head>
	<title>Katalog Produk & Order Online | FD Digital Printing</title>
	<meta
		name="description"
		content="Toko Online & E-Commerce Resmi FD Digital Printing Sidoarjo: Belanja spanduk, banner outdoor, stiker label kemasan, brosur A3+, dan kartu nama dengan harga transparan dan bayar QRIS instan."
	/>
</svelte:head>

<div class="min-h-screen overflow-x-hidden bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 antialiased selection:bg-[#2563eb]/20 transition-colors">
	<!-- Navbar Header -->
	<header class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 dark:bg-slate-900/95 dark:border-slate-800 backdrop-blur-md transition-colors">
		<div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:py-3">
			<!-- Logo & Teks Pojok Kiri Menuju Compro (/) -->
			<a href="/" title="Kembali ke Company Profile" class="group flex items-center gap-2.5 sm:gap-3 transition">
				<img
					src="/logo.png"
					alt="Logo FD Digital Printing"
					class="h-9 w-9 sm:h-10 sm:w-10 rounded-xl object-contain shadow-2xs group-hover:scale-105 transition-transform"
				/>
				<div class="leading-tight">
					<span class="block text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight group-hover:text-[#2563eb] transition-colors">FD Digital Printing</span>
					<span class="block text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">Toko Online & E-Commerce</span>
				</div>
			</a>

			<!-- Kanan: Status Pesanan + Button Masuk / Login (Desktop) + ThemeToggle + Telegram -->
			<div class="flex items-center gap-2">
				{#if data.user}
					<a
						href="/status-order"
						class="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs hover:border-[#2563eb] hover:text-[#2563eb] transition active:scale-95"
						title="Lacak Status Pesanan / Riwayat Transaksi"
					>
						<PackageCheck class="h-3.5 w-3.5 text-[#2563eb]" />
						<span>Status Pesanan</span>
					</a>

					<a
						href="/cart"
						class="hidden md:flex relative h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#2563eb] transition active:scale-95"
						title="Keranjang Belanja"
					>
						<ShoppingCart class="h-4 w-4 text-[#2563eb]" />
						{#if cart.count > 0}
							<span class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-black text-white shadow-xs">
								{cart.count}
							</span>
						{/if}
					</a>
				{/if}

				{#if data.user}
					<a
						href={data.user.role === 'operator' ? '/order' : '/dashboard'}
						class="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition active:scale-95"
					>
						<User class="h-3.5 w-3.5" />
						<span>{data.user.role === 'customer' ? 'Akun Saya' : 'Dashboard'}</span>
					</a>
				{:else}
					<a
						href="/sign-in"
						class="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-2xs hover:border-[#2563eb] hover:text-[#2563eb] transition active:scale-95"
					>
						<LogIn class="h-3.5 w-3.5 text-[#2563eb]" />
						<span>Masuk</span>
					</a>
				{/if}

				<ThemeToggle class="h-9 w-9 sm:h-10 sm:w-10" />

				<a
					href={data.company.telegramUrl}
					target="_blank"
					rel="noopener"
					aria-label="Telegram FD Printing"
					class="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-[#229ED9] text-white shadow-md shadow-[#229ED9]/20 transition hover:bg-[#1e8ec3] hover:scale-105 active:scale-95"
				>
					<TelegramIcon class="h-5 w-5" />
				</a>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-7xl px-4 py-6 sm:py-10">
		<!-- Store Hero / Banner -->
		<div class="mb-8 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 text-slate-900 dark:text-slate-100 shadow-xs relative overflow-hidden">
			<div class="relative z-10 max-w-3xl">
				<a
					href="/"
					class="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline mb-2"
				>
					<ArrowLeft class="h-3.5 w-3.5" /> Beranda
				</a>
				<h1 class="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
					Katalog Produk & Percetakan Online
				</h1>
				<p class="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
					Pilih bahan, atur ukuran atau jumlah, lalu bayar langsung via QRIS.
				</p>
				<div class="mt-4 flex flex-wrap items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
					<span class="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-700 font-medium">
						<Wallet class="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> QRIS & Transfer Otomatis
					</span>
					<span class="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-700 font-medium">
						<Clock class="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Buka s/d 02.00 WIB
					</span>
					<span class="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-700 font-medium">
						<Zap class="h-3.5 w-3.5 text-amber-500" /> Bisa Ditunggu / Kilat
					</span>
				</div>
			</div>
		</div>

		<!-- Category Filter & Search -->
		<div class="mb-8 flex flex-col md:flex-row items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-5">
			<!-- Category Tabs -->
			<div class="flex items-center gap-2 overflow-x-auto no-scrollbar w-full md:w-auto py-1">
				{#each categories as cat}
					<button
						type="button"
						onclick={() => (selectedCategory = cat)}
						class="shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer {selectedCategory === cat
							? 'bg-blue-600 text-white shadow-xs'
							: 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/80 border border-slate-200/90 dark:border-slate-700'}"
					>
						{cat}
					</button>
				{/each}
			</div>

			<!-- Search -->
			<div class="relative w-full md:w-72">
				<Search class="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
				<input
					type="text"
					bind:value={searchQuery}
					placeholder="Cari produk cetak..."
					class="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 py-2 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2563eb] focus:outline-none focus:ring-1 focus:ring-[#2563eb]"
				/>
			</div>
		</div>

		{#snippet productCard(item: (typeof data.items)[number], horizontal = false)}
			{@const photoUrl = getProductImageUrl(item)}
			{@const isKonsultasi = isConsultationProduct(item)}
			<div
				class="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:bg-slate-900 dark:border-slate-800 shadow-xs hover:border-[#2563eb]/60 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 {horizontal
					? 'w-[185px] sm:w-[225px] shrink-0 snap-start'
					: ''}"
			>
				<!-- Photo -->
				<a href={item.url} class="relative block aspect-[4/3] sm:h-44 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
					<img
						src={photoUrl}
						alt={item.name}
						class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
						loading="lazy"
					/>
					<span
						class="absolute top-2 left-2 rounded-lg px-2 py-0.5 text-[10px] font-bold shadow-xs backdrop-blur-xs {isKonsultasi
							? 'bg-amber-500/95 text-white'
							: 'bg-emerald-600/95 text-white'}"
					>
						{isKonsultasi ? 'Konsultasi' : 'Siap Checkout'}
					</span>
					<span class="absolute bottom-2 right-2 rounded-lg bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold text-slate-800 dark:text-slate-200 shadow-xs">
						{item.unit}
					</span>
				</a>

				<!-- Content -->
				<div class="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
					<a href={item.url} class="block">
						<span class="text-[10px] font-bold text-[#2563eb] uppercase tracking-wider">{item.category}</span>
						<h3 class="mt-0.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-[#2563eb] transition-colors">
							{item.name}
						</h3>
						<p class="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
							Mulai <strong class="text-xs sm:text-sm font-black text-slate-900 dark:text-white">{rupiah(item.price)}</strong><span class="text-[10px] sm:text-xs text-slate-400">{SATUAN_SINGKAT[item.unit] ?? ''}</span>
						</p>
					</a>

					<div class="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2">
						<a
							href={item.url}
							class="flex-1 flex items-center justify-center gap-1 sm:gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 py-2 px-3 text-[11px] sm:text-xs font-bold text-white shadow-xs transition active:scale-95"
						>
							<ShoppingCart class="h-3.5 w-3.5" />
							<span>Order</span>
						</a>

						<a
							href={waLink(`Halo FD Digital Printing, saya mau konsultasi produk: ${item.name}.`)}
							target="_blank"
							rel="noopener"
							title="Chat WhatsApp"
							class="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-400 hover:bg-green-100 transition active:scale-95 border border-green-200/80 dark:border-green-800"
						>
							<WhatsappIcon class="h-4 w-4" />
						</a>
					</div>
				</div>
			</div>
		{/snippet}

		<!-- Product Listings: Horizontal Category Shelves (Printku Style) or Filtered Grid -->
		{#if filteredItems.length === 0}
			<div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
				<Search class="h-10 w-10 text-slate-400 mx-auto mb-3" />
				<h3 class="text-base font-bold text-slate-900 dark:text-white">Produk tidak ditemukan</h3>
				<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
					Coba kata kunci lain atau tampilkan semua kategori produk.
				</p>
				<button
					type="button"
					onclick={() => {
						selectedCategory = 'Semua';
						searchQuery = '';
					}}
					class="mt-4 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer"
				>
					Reset Filter
				</button>
			</div>
		{:else if isShelfMode}
			<div class="space-y-10">
				{#each groupedByCategory as group}
					<section>
						<div class="mb-3.5 flex items-end justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2">
							<div>
								<h2 class="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight border-b-2 border-blue-600 inline-block pb-1 -mb-2.5">
									{group.category}
								</h2>
								<span class="ml-2 text-xs text-slate-400 font-medium">({group.items.length})</span>
							</div>
							<button
								type="button"
								onclick={() => (selectedCategory = group.category)}
								class="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
							>
								<span>Lihat Semua</span>
								<ArrowRight class="h-3.5 w-3.5" />
							</button>
						</div>

						<div class="relative group/shelf">
							<button
								type="button"
								aria-label={`Geser kiri ${group.category}`}
								onclick={() => scrollShelf(group.category, 'left')}
								class="hidden sm:flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 shadow-md opacity-0 group-hover/shelf:opacity-100 hover:border-blue-600 hover:text-blue-600 transition cursor-pointer"
							>
								<ChevronLeft class="h-4 w-4" />
							</button>

							<div
								bind:this={shelfEls[group.category]}
								class="flex gap-3.5 sm:gap-4 overflow-x-auto pb-3 pt-1 snap-x snap-mandatory no-scrollbar scroll-smooth"
							>
								{#each group.items as item}
									{@render productCard(item, true)}
								{/each}
							</div>

							<button
								type="button"
								aria-label={`Geser kanan ${group.category}`}
								onclick={() => scrollShelf(group.category, 'right')}
								class="hidden sm:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 shadow-md opacity-0 group-hover/shelf:opacity-100 hover:border-blue-600 hover:text-blue-600 transition cursor-pointer"
							>
								<ChevronRight class="h-4 w-4" />
							</button>
						</div>
					</section>
				{/each}
			</div>
		{:else}
			<div class="mb-4 text-xs text-slate-500 dark:text-slate-400">
				Menampilkan <strong class="text-slate-900 dark:text-white">{filteredItems.length}</strong> dari {data.items.length} produk
			</div>
			<div class="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
				{#each filteredItems as item}
					{@render productCard(item, false)}
				{/each}
			</div>
		{/if}

		<!-- Link to Machines & Company Profile -->
		<div class="mt-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
			<div class="flex flex-col sm:flex-row items-center gap-3">
				<div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb]">
					<Cpu class="h-6 w-6" />
				</div>
				<div>
					<h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Cek Spesifikasi Mesin Cetak</h3>
					<p class="text-xs text-slate-500 dark:text-slate-400">Lihat daftar mesin produksi, bahan yang didukung, dan contoh hasil cetaknya.</p>
				</div>
			</div>
			<div class="flex flex-wrap items-center justify-center gap-2.5">
				<a
					href="/mesin"
					class="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition"
				>
					<Cpu class="h-3.5 w-3.5" />
					<span>Mesin Cetak</span>
				</a>
				<a
					href="/"
					class="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-200 hover:border-[#2563eb] transition"
				>
					<ArrowLeft class="h-3.5 w-3.5" />
					<span>Beranda</span>
				</a>
			</div>
		</div>
	</main>

	<!-- Footer -->
	<footer class="mt-16 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
		<div class="mx-auto max-w-7xl px-4 py-8 pb-24 md:pb-8">
			<div class="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-center sm:text-left">
				<div class="flex flex-wrap items-center justify-center gap-2.5">
					<img src="/logo.png" alt="Logo" class="h-6 w-6 rounded-md object-contain" />
					<span class="font-bold text-slate-900 dark:text-white">FD Digital Printing</span>
					<span class="text-slate-400">·</span>
					<span>{data.company.alamatLengkap}</span>
				</div>
				<div class="flex flex-wrap items-center justify-center gap-4 font-medium">
					<a href="/" class="hover:text-[#2563eb]">Company Profile</a>
					<a href="/mesin" class="hover:text-[#2563eb]">Armada Mesin</a>
					<a href="/pesan" class="hover:text-[#2563eb]">Form Order</a>
				</div>
			</div>
		</div>
	</footer>

	<!-- Floating WhatsApp Button -->
	<a
		href={WA_UMUM}
		target="_blank"
		rel="noopener"
		aria-label="Chat WhatsApp FD Digital Printing"
		class="fixed right-4 bottom-20 md:bottom-6 sm:right-6 z-40 flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-green-600 text-white shadow-xl shadow-green-600/30 transition hover:scale-105 hover:bg-green-700 active:scale-95"
	>
		<WhatsappIcon class="h-6 w-6 sm:h-7 sm:w-7" />
	</a>

	<!-- Modal Riwayat Pesanan Tamu -->
	<GuestOrderModal bind:open={guestHistoryOpen} />
</div>
