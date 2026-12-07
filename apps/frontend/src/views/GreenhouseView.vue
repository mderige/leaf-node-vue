<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Droplets, LayoutGrid, Sun, Thermometer, Wind } from '@lucide/vue'
import ChartPlaceholder from '@/components/common/ChartPlaceholder.vue'
import HealthBadge from '@/components/common/HealthBadge.vue'
import GreenhouseStage from '@/components/greenhouse/GreenhouseStage.vue'
import HealthLegend from '@/components/greenhouse/HealthLegend.vue'
import ReadingTile from '@/components/greenhouse/ReadingTile.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { displayTemperature, TEMPERATURE_SYMBOLS } from '@/lib/temperatureUnit'
import { useProfileStore } from '@/stores/profile'

const profileStore = useProfileStore()

// Sample readings. Temperatures are kept in °F and shown in the collector's chosen unit.
const temperature = { fahrenheit: 74, targetFahrenheit: [68, 82] as const }

const readings = computed(() => {
  const unit = profileStore.temperatureUnit ?? 'celsius'
  const symbol = TEMPERATURE_SYMBOLS[unit]
  const [low, high] = temperature.targetFahrenheit.map((fahrenheit) => displayTemperature(fahrenheit, unit))
  return [
    { label: 'Soil moisture', value: '42', unit: '%', icon: Droplets, status: 'healthy', hint: 'Target 35–60%' },
    { label: 'Temperature', value: String(displayTemperature(temperature.fahrenheit, unit)), unit: symbol, icon: Thermometer, status: 'healthy', hint: `Target ${low}–${high}${symbol}` },
    { label: 'Humidity', value: '58', unit: '%', icon: Wind, status: 'at-risk', hint: 'Target 60–80%' },
    { label: 'Light', value: '12.4k', unit: 'lux', icon: Sun, status: 'healthy', hint: 'Target 10k–20k lux' },
  ] as const
})
</script>

<template>
  <GreenhouseStage title="My Greenhouse" subtitle="Six featured plants reporting live from your sensors.">
    <template #actions>
      <Button variant="outline" class="border-ivory/25 bg-transparent text-ivory hover:bg-ivory/10 hover:text-ivory">
        <LayoutGrid aria-hidden="true" />
        Arrange plants
      </Button>
    </template>
    <template #footer>
      <HealthLegend tone="dark" />
    </template>
  </GreenhouseStage>

  <aside
    aria-labelledby="selected-plant"
    class="w-full shrink-0 overflow-y-auto border-l border-forest-900/20 bg-background lg:w-[400px]"
  >
    <div class="space-y-6 p-6">
      <div class="space-y-2">
        <p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">Selected plant</p>
        <h2 id="selected-plant" class="text-2xl font-medium text-ink">Anthurium crystallinum</h2>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <HealthBadge status="at-risk" />
          <span class="text-sm text-muted-foreground">Last reading 2 min ago</span>
        </div>
      </div>

      <section aria-labelledby="readings-heading">
        <h3 id="readings-heading" class="sr-only">Live readings</h3>
        <div class="grid grid-cols-2 gap-3">
          <ReadingTile v-for="reading in readings" :key="reading.label" v-bind="reading" />
        </div>
      </section>

      <Separator />

      <section aria-labelledby="history-heading" class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 id="history-heading" class="font-heading text-lg font-medium">History</h3>
          <Tabs default-value="24h">
            <TabsList aria-label="Time range">
              <TabsTrigger value="24h">24h</TabsTrigger>
              <TabsTrigger value="7d">7d</TabsTrigger>
              <TabsTrigger value="30d">30d</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ChartPlaceholder label="Sensor history chart" />
      </section>

      <Button variant="outline" class="w-full bg-card" as-child>
        <RouterLink to="/collection/p-1">
          Open plant record
          <ArrowRight aria-hidden="true" />
        </RouterLink>
      </Button>
    </div>
  </aside>
</template>
