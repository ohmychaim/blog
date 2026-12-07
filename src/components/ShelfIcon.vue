<script setup lang="ts">
import { mdiArrowTopRight, mdiChevronDown, mdiClose, mdiGithub, mdiInboxOutline, mdiLeaf, mdiMagnify, mdiStarFourPointsOutline, mdiStarOutline, mdiViewGridOutline, mdiViewListOutline } from '@mdi/js';
defineProps<{ name: keyof typeof paths }>();
const paths = { arrow: mdiArrowTopRight, chevron: mdiChevronDown, close: mdiClose, github: mdiGithub, inbox: mdiInboxOutline, leaf: mdiLeaf, search: mdiMagnify, spark: mdiStarFourPointsOutline, star: mdiStarOutline, grid: mdiViewGridOutline, list: mdiViewListOutline };
</script>
<template><VIcon :icon="paths[name]" aria-hidden="true" /></template>
