#include <windows.h>

extern "C" __declspec(dllexport) int liquidInit() {
    return 1;
}

extern "C" __declspec(dllexport) int glassPulse(int seed) {
    return (seed * 1337) ^ 0x5A;
}

BOOL WINAPI DllMain(HINSTANCE hinstDLL, DWORD fdwReason, LPVOID lpvReserved) {
    (void)hinstDLL;
    (void)lpvReserved;
    if (fdwReason == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(hinstDLL);
    }
    return TRUE;
}