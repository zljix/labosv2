from machine import Pin, PWM
from time import ticks_ms

CONFIG = {'source': 'DS18B20', 'dq_pin': 4, 'led_pin': 21, 'servo_pin': 14,
          'sample_period_ms': 2000, 'offset_c': 0.0, 'servo_enabled': True,
          'servo_min_us': 1000, 'servo_max_us': 2000, 'closed_us': 1200, 'open_us': 1700}

class Izlazi:
    source = "DS18B20"

    def now_ms(self):
        return ticks_ms()

    def setup(self, config):
        self.config = config
        self.led = Pin(21, Pin.OUT)
        self.servo = PWM(Pin(14), freq=50)

    def apply_target(self, otvoren):
        from vent_model_ucenik import select_pulse
        impuls = select_pulse(otvoren, self.config)
        if impuls is None:
            raise ValueError('Provjeri S2 i granice impulsa.')
        self.servo.duty_u16(round(impuls * 65535 / 20000))
        self.led.value(otvoren)

    def close(self):
        self.servo.deinit()
