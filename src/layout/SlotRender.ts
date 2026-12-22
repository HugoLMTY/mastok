import { defineComponent, type PropType, type Slot } from 'vue'

/** Renders a slot function (from an injected slots object) with its arguments. Internal. */
export default defineComponent({
  name: 'MLayoutSlot',
  props: {
    slot: { type: Function as PropType<Slot>, required: true },
    args: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  setup(props) {
    return () => props.slot(props.args)
  },
})
