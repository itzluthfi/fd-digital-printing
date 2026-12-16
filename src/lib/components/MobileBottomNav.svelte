<script lang="ts">
	import { page } from '$app/state';
	import { Home, Store, PackageCheck, ShoppingCart, User, LogIn } from 'lucide-svelte';
	import { cart } from '#lib/cart.svelte';

	const user = $derived(page.data?.user ?? null);
	const pathname = $derived(page.url.pathname);

	const accountHref = $derived(
		user ? (user.role === 'operator' ? '/order' : '/dashboard') : '/sign-in'
	);
	const accountLabel = $derived(
		user ? (user.role === 'customer' ? 'Akun' : 'Panel') : 'Masuk'
	);

	const isHome = $derived(pathname === '/');
	const isKatalog = $derived(
		pathname === '/katalog' || pathname.startsWith('/produk') || pathname === '/mesin'
	);
	const isLacak = $derived(pathname.startsWith('/status-order'));
	const isCart = $derived(pathname.startsWith('/cart') || pathname.startsWith('/checkout'));
	const isAccount = $derived(pathname.startsWith('/sign-in') || pathname.startsWith('/sign-up'));
</script>

<nav
	aria-label="Navigasi Mobile"
	class="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(0,0,0,0.06)] md:hidden dark:border-slate-800 dark:bg-slate-900/95 pb-[env(safe-area-inset-bottom)]"
>
	<div class="mx-auto grid h-16 max-w-lg items-center px-1 {user ? 'grid-cols-5' : 'grid-cols-3'}">
		<a
			href="/"
			aria-current={isHome ? 'page' : undefined}
			class="flex h-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition active:scale-95 {isHome
				? 'font-bold text-blue-600 dark:text-[#38c8ff]'
				: 'font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}"
		>
			<Home class="h-5 w-5" />
			<span class="truncate">Beranda</span>
		</a>

		<a
			href="/katalog"
			aria-current={isKatalog ? 'page' : undefined}
			class="flex h-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition active:scale-95 {isKatalog
				? 'font-bold text-blue-600 dark:text-[#38c8ff]'
				: 'font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}"
		>
			<Store class="h-5 w-5" />
			<span class="truncate">Katalog</span>
		</a>

		{#if user}
			<a
				href="/status-order"
				aria-current={isLacak ? 'page' : undefined}
				class="flex h-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition active:scale-95 {isLacak
					? 'font-bold text-blue-600 dark:text-[#38c8ff]'
					: 'font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}"
			>
				<PackageCheck class="h-5 w-5" />
				<span class="truncate">Lacak</span>
			</a>

			<a
				href="/cart"
				aria-current={isCart ? 'page' : undefined}
				class="relative flex h-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition active:scale-95 {isCart
					? 'font-bold text-blue-600 dark:text-[#38c8ff]'
					: 'font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}"
			>
				<div class="relative">
					<ShoppingCart class="h-5 w-5" />
					{#if cart.count > 0}
						<span
							class="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-black text-white shadow-xs"
						>
							{cart.count > 99 ? '99+' : cart.count}
						</span>
					{/if}
				</div>
				<span class="truncate">Keranjang</span>
			</a>
		{/if}

		<a
			href={accountHref}
			aria-current={isAccount ? 'page' : undefined}
			class="flex h-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition active:scale-95 {isAccount
				? 'font-bold text-blue-600 dark:text-[#38c8ff]'
				: 'font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}"
		>
			{#if user}
				<User class="h-5 w-5" />
			{:else}
				<LogIn class="h-5 w-5" />
			{/if}
			<span class="truncate">{accountLabel}</span>
		</a>
	</div>
</nav>
