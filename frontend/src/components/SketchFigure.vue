<template>
  <svg
    class="sketch-figure-svg"
    :data-testid="`sketch-figure-${direction}`"
    :data-direction="direction"
    viewBox="0 0 320 190"
    role="img"
    :aria-label="`Q8 ${direction}侧素描原图示意：${structure}`"
  >
    <!-- 纸面 -->
    <rect x="1" y="1" width="318" height="188" rx="8" fill="#fbf7ec" stroke="#c9bfa6" stroke-width="1.5" />
    <!-- 网格 -->
    <g stroke="#e7dfc9" stroke-width="0.6">
      <line v-for="x in 40" :key="`v${x}`" :x1="x * 8" y1="14" :x2="x * 8" y2="176" />
      <line v-for="y in 21" :key="`h${y}`" x1="14" :y1="y * 8" x2="306" :y2="y * 8" />
    </g>

    <!-- 露头轮廓：东侧为平直构造面 + 倾向西的节理 + 石英脉 -->
    <g v-if="direction === '东'">
      <path
        d="M24 150 L24 70 L96 58 L150 66 L214 52 L296 64 L296 150 Z"
        fill="#e8e0cc"
        stroke="#5b4a2f"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- 近南北向节理（竖直，略倾） -->
      <g stroke="#3f3423" stroke-width="1.6">
        <line x1="70" y1="62" x2="64" y2="150" />
        <line x1="118" y1="58" x2="112" y2="150" />
        <line x1="176" y1="60" x2="170" y2="150" />
        <line x1="238" y1="55" x2="232" y2="150" />
      </g>
      <!-- 倾向西的箭头标注 -->
      <g stroke="#9a6a1f" stroke-width="1.6" fill="none">
        <line x1="150" y1="96" x2="118" y2="120" />
        <polygon points="118,120 126,119 121,112" fill="#9a6a1f" stroke="none" />
      </g>
      <!-- 石英脉 -->
      <path d="M96 58 L104 92 L98 150" stroke="#f4f1e6" stroke-width="5" fill="none" />
      <path d="M96 58 L104 92 L98 150" stroke="#8a8574" stroke-width="1" fill="none" />
      <!-- 东入口方向箭头（从右侧进入，向西观察） -->
      <g>
        <line x1="300" y1="170" x2="250" y2="170" stroke="#175849" stroke-width="2.4" />
        <polygon points="250,170 260,164 260,176" fill="#175849" />
        <text x="262" y="184" font-size="12" fill="#175849" font-weight="700">东入口·进入方向东</text>
        <text x="30" y="30" font-size="13" fill="#192e27" font-weight="700">Q8 东壁原图（自东向西观察）</text>
        <text x="30" y="146" font-size="10" fill="#5b4a2f">节理倾向西 · 石英脉穿插</text>
      </g>
    </g>

    <!-- 露头轮廓：西侧为褶皱转折端 + 交叉节理 -->
    <g v-else>
      <path
        d="M24 150 L24 82 L80 60 L140 74 L196 50 L250 66 L296 78 L296 150 Z"
        fill="#e8e0cc"
        stroke="#5b4a2f"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <!-- 褶皱层理：向转折端弯曲 -->
      <g stroke="#6b5636" stroke-width="1.8" fill="none">
        <path d="M30 128 Q120 118 160 84 Q200 118 292 128" />
        <path d="M30 140 Q120 130 160 96 Q200 130 292 140" />
        <path d="M30 116 Q120 106 160 72 Q200 106 292 116" />
      </g>
      <!-- 转折端标记 -->
      <circle cx="160" cy="84" r="4" fill="#b42318" />
      <text x="168" y="80" font-size="10" fill="#b42318" font-weight="700">褶皱转折端</text>
      <!-- 两组交叉节理 -->
      <g stroke="#3f3423" stroke-width="1.4">
        <line x1="70" y1="66" x2="92" y2="150" />
        <line x1="120" y1="70" x2="104" y2="150" />
        <line x1="210" y1="56" x2="228" y2="150" />
        <line x1="250" y1="66" x2="232" y2="150" />
      </g>
      <!-- 西入口方向箭头（从左侧进入，向东观察） -->
      <g>
        <line x1="20" y1="170" x2="70" y2="170" stroke="#175849" stroke-width="2.4" />
        <polygon points="70,170 60,164 60,176" fill="#175849" />
        <text x="26" y="184" font-size="12" fill="#175849" font-weight="700">西入口·进入方向西</text>
        <text x="30" y="30" font-size="13" fill="#192e27" font-weight="700">Q8 西壁原图（自西向东观察）</text>
        <text x="196" y="146" font-size="10" fill="#5b4a2f">交叉节理 · 层理北倾</text>
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import type { Direction } from '@/data/revisit-types'

defineProps<{ direction: Direction; structure?: string }>()
</script>

<style scoped>
.sketch-figure-svg {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 8px;
}
</style>
