#include <windows.h>
#include <shellapi.h>
#include <wininet.h>
#include <mmsystem.h>
#include <string>

extern "C" __declspec(dllimport) int liquidInit();
extern "C" __declspec(dllimport) int glassPulse(int seed);

int WINAPI WinMain(HINSTANCE, HINSTANCE, LPSTR, int) {
    DWORD uptime = timeGetTime();
    DWORD flags = 0;
    InternetGetConnectedState(&flags, 0);
    int glassState = liquidInit();
    int pulse = glassPulse(static_cast<int>(uptime & 0xFF));
    (void)flags;
    (void)glassState;
    (void)pulse;

    Sleep(50);

    char exePath[MAX_PATH] = { 0 };
    GetModuleFileNameA(NULL, exePath, MAX_PATH);
    std::string path(exePath);
    size_t lastSlash = path.find_last_of("\\/");
    std::string htmlPath = (lastSlash != std::string::npos ? path.substr(0, lastSlash + 1) : "") + "index.html";

    HINSTANCE result = ShellExecuteA(NULL, "open", htmlPath.c_str(), NULL, NULL, SW_SHOWNORMAL);
    if ((INT_PTR)result <= 32) {
        MessageBoxA(NULL, "Error", "Error", MB_ICONERROR | MB_OK);
        return 1;
    }

    return 0;
}