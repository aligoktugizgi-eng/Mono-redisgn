"""Windows sends programs without a window to its slow, thrifty cores. This asks for the fast ones."""
import ctypes
import os


class State(ctypes.Structure):
    _fields_ = [(name, ctypes.c_ulong) for name in ("version", "control", "state")]


def full_speed(process=None):
    if os.name != "nt":
        return
    kernel, state = ctypes.windll.kernel32, State(1, 1, 0)
    kernel.GetCurrentProcess.restype = ctypes.c_void_p
    kernel.SetProcessInformation(ctypes.c_void_p(process or kernel.GetCurrentProcess()), 4, ctypes.byref(state), ctypes.sizeof(state))


full_speed()
