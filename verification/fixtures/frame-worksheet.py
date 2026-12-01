import framebuf, _lab
buf = bytearray(1024)
fb = framebuf.FrameBuffer(buf,128,64,framebuf.MONO_VLSB)
for x in (120,125):
    fb.fill(0)
    fb.pixel(2,2,1)
    fb.pixel(5,2,1)
    fb.fill_rect(x,20,6,4,1)
    _lab.show(buf)
