<script lang="ts">
	import { onMount } from 'svelte';
	import type { ECharts, EChartsCoreOption } from 'echarts/core';

	let {
		option,
		height = 260,
		label
	}: { option: EChartsCoreOption; height?: number; label: string } = $props();

	let el: HTMLDivElement;
	let chart = $state.raw<ECharts | null>(null);
	let dark = $state(false);

	async function loadECharts() {
		const [echarts, charts, components, renderers] = await Promise.all([
			import('echarts/core'),
			import('echarts/charts'),
			import('echarts/components'),
			import('echarts/renderers')
		]);
		// Sadece kullanılan parçalar kaydedilir: paket boyutu küçük kalır.
		echarts.use([
			charts.BarChart,
			charts.GraphChart,
			charts.LineChart,
			components.GridComponent,
			components.LegendComponent,
			components.TooltipComponent,
			renderers.CanvasRenderer
		]);
		return echarts;
	}

	function themed(opt: EChartsCoreOption): EChartsCoreOption {
		const css = getComputedStyle(document.documentElement);
		const fg = css.getPropertyValue('--muted').trim();
		const border = css.getPropertyValue('--border').trim();
		const surface = css.getPropertyValue('--surface').trim();
		return {
			backgroundColor: 'transparent',
			textStyle: { color: fg, fontFamily: 'inherit' },
			color: [css.getPropertyValue('--accent').trim(), '#e0a33a', '#2fb39a', '#d2577f'],
			tooltip: {
				backgroundColor: surface,
				borderColor: border,
				textStyle: { color: css.getPropertyValue('--fg').trim() }
			},
			...opt,
			// eksen çizgilerini temaya uydur
			xAxis: withAxis(opt.xAxis, border),
			yAxis: withAxis(opt.yAxis, border)
		};
	}

	function withAxis(axis: unknown, border: string): unknown {
		if (!axis || typeof axis !== 'object') return axis;
		const style = {
			axisLine: { lineStyle: { color: border } },
			splitLine: { lineStyle: { color: border } }
		};
		return Array.isArray(axis)
			? axis.map((a: object) => ({ ...style, ...a }))
			: { ...style, ...axis };
	}

	onMount(() => {
		const mq = matchMedia('(prefers-color-scheme: dark)');
		dark = mq.matches;
		const onScheme = () => (dark = mq.matches);
		mq.addEventListener('change', onScheme);

		let disposed = false;
		// ECharts büyük bir kütüphane: sadece grafik görününce yüklenir.
		void loadECharts().then((echarts) => {
			if (!disposed) chart = echarts.init(el, null, { renderer: 'canvas' });
		});
		const ro = new ResizeObserver(() => chart?.resize());
		ro.observe(el);
		return () => {
			disposed = true;
			mq.removeEventListener('change', onScheme);
			ro.disconnect();
			chart?.dispose();
			chart = null;
		};
	});

	$effect(() => {
		void dark; // tema değişince yeniden boya
		chart?.setOption(themed(option), true);
	});
</script>

<div
	bind:this={el}
	style="height: {height}px"
	class="w-full min-w-0 overflow-hidden"
	role="img"
	aria-label={label}
></div>
