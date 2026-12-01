from machine import Pin, I2C

bus = I2C(0, sda=Pin(8), scl=Pin(9), freq=100000)
address = 0x38
print(bus.scan())
for msg in (bytes([0x10, 0x20]), bytes([0x33, 0x44, 0x55])):
    bus.writeto(address, msg)
    print(bus.readfrom(address, len(msg)))
try:
    bus.readfrom(address, 3)
except OSError:
    print("Prekid")
print(bus.scan())
print(bus.scan())
print(bus.readfrom(address, 3))
