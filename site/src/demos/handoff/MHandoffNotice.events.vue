<script setup lang="ts">
import { useMastokLocale } from 'mastok'
import { MHandoffNotice } from 'mastok/handoff'
import { createFakeHandoff } from './data/fakeHandoff'
import './data/demo.css'

const locale = useMastokLocale()
const fake = createFakeHandoff(locale)
</script>

<template>
  <div class="hd" style="height: 220px">
    <div class="hd-body">
      <div class="hd-row">
        <button type="button" class="hd-btn" @click="fake.sent()">{{ locale === 'fr' ? 'Envoyé' : 'Sent' }}</button>
        <button type="button" class="hd-btn" @click="fake.receive()">{{ locale === 'fr' ? 'Reçu' : 'Received' }}</button>
        <button type="button" class="hd-btn" @click="fake.fail('timeout')">{{ locale === 'fr' ? 'Sans réponse' : 'No answer' }}</button>
        <button type="button" class="hd-btn" @click="fake.fail('failed', 'quota exceeded')">{{ locale === 'fr' ? 'Erreur expliquée' : 'Explained error' }}</button>
      </div>
    </div>
    <MHandoffNotice :handoff="fake.handoff" :explain="(e) => (e.reason === 'failed' ? e.message : null)" />
  </div>
</template>
