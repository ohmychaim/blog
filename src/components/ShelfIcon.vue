<script setup lang="ts">
import { mdiAccountOutline, mdiArrowTopRight, mdiBookOpenPageVariantOutline, mdiChevronDown, mdiClose, mdiGithub, mdiInboxOutline, mdiLeaf, mdiMagnify, mdiStarFourPointsOutline, mdiStarOutline, mdiTrendingUp, mdiViewGridOutline, mdiViewListOutline } from '@mdi/js';
defineProps<{ name: keyof typeof paths }>();
const paths = { person: mdiAccountOutline, book: mdiBookOpenPageVariantOutline, arrow: mdiArrowTopRight, chevron: mdiChevronDown, close: mdiClose, github: mdiGithub, inbox: mdiInboxOutline, leaf: mdiLeaf, search: mdiMagnify, spark: mdiStarFourPointsOutline, star: mdiStarOutline, trending: mdiTrendingUp, grid: mdiViewGridOutline, list: mdiViewListOutline };
</script>
<template><VIcon :icon="paths[name]" aria-hidden="true" /></template>
