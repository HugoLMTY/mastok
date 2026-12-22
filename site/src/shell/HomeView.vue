<template>
  <div class="s-page s-home">
    <Hero />
    <Scene v-for="group in groups" :key="group.id" :group="group" v-bind="SCENES[group.id]" />
  </div>
</template>

<script setup lang="ts">
import Hero from '../home/Hero.vue'
import Scene from '../home/Scene.vue'
import { SCENES } from '../home/scenes'
import { grouped, pages } from './registry'
import '../css/home.scss'

const groups = grouped(pages)
</script>
