class VUMeterProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0]
    if (input && input.length > 0) {
      const channel = input[0]
      let sum = 0
      for (let i = 0; i < channel.length; i++) {
        sum += channel[i] * channel[i]
      }
      this.port.postMessage({ volume: Math.sqrt(sum / channel.length) })
    }
    return true
  }
}

registerProcessor('vumeter', VUMeterProcessor)
