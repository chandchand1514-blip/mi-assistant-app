import React, { useState, useEffect } from 'react';
import { Download, Loader2, CheckCircle2, ShieldCheck, ArrowLeft, ExternalLink, Smartphone } from 'lucide-react';

export const ApkStandalonePage: React.FC = () => {
  const [appName, setAppName] = useState('Staff Attendance');
  const [packageName, setPackageName] = useState('com.staff.attendance');
  const [version, setVersion] = useState('1.0.0');
  const [appUrl, setAppUrl] = useState('');
  const [isBuildingApk, setIsBuildingApk] = useState(false);
  const [apkBuildStep, setApkBuildStep] = useState<string | null>(null);
  const [apkDownloadedFile, setApkDownloadedFile] = useState<string | null>(null);
  const [apkError, setApkError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qName = params.get('name');
      const qPkg = params.get('pkg') || params.get('packageName');
      const qVer = params.get('version');
      const qUrl = params.get('url');
      const qId = params.get('id');

      // Try reading from localStorage if params are missing or partial
      const stored = localStorage.getItem('android_apps_config');
      let foundApp: any = null;
      if (stored) {
        try {
          const list = JSON.parse(stored);
          if (Array.isArray(list) && list.length > 0) {
            foundApp = qId ? list.find((a: any) => a.id === qId) : list[0];
          }
        } catch {}
      }

      if (qName) setAppName(qName);
      else if (foundApp?.name) setAppName(foundApp.name);

      if (qPkg) setPackageName(qPkg);
      else if (foundApp?.packageName) setPackageName(foundApp.packageName);

      if (qVer) setVersion(qVer);
      else if (foundApp?.version) setVersion(foundApp.version);

      if (qUrl) setAppUrl(qUrl);
      else if (foundApp?.url) setAppUrl(foundApp.url);
    } catch (e) {
      console.warn("Error parsing URL params:", e);
    }
  }, []);

  const handleDownloadApk = async () => {
    setIsBuildingApk(true);
    setApkError(null);
    setApkDownloadedFile(null);
    setApkBuildStep('1/4: Configuring Android Manifest & App Permissions...');

    try {
      const stepTimer1 = setTimeout(() => {
        setApkBuildStep('2/4: Compiling Native Java bytecode (.dex)...');
      }, 700);

      const stepTimer2 = setTimeout(() => {
        setApkBuildStep('3/4: Packaging App Icons & Resources...');
      }, 1400);

      const stepTimer3 = setTimeout(() => {
        setApkBuildStep('4/4: Signing APK with Android Keystore (v1/v2/v3)...');
      }, 2100);

      const response = await fetch('/api/build-apk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: appName,
          packageName: packageName,
          version: version,
          url: appUrl || window.location.origin,
        }),
      });

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(stepTimer3);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to build APK (HTTP ${response.status})`);
      }

      const blob = await response.blob();
      const contentDisposition = response.headers.get('Content-Disposition');
      let fileName = `${appName.replace(/[^a-zA-Z0-9_-]/g, '_')}.apk`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          fileName = match[1];
        }
      }

      // Download file to user device
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(a);

      setApkDownloadedFile(fileName);
      setApkBuildStep('✓ APK file downloaded successfully!');
    } catch (err: any) {
      console.error("APK Build Error:", err);
      setApkError(err.message || 'Failed to compile and download APK.');
    } finally {
      setIsBuildingApk(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white text-black p-4 sm:p-6 flex flex-col items-center justify-center font-sans">
      <div className="w-full max-w-md mx-auto space-y-4">
        
        {/* Navigation & Back Header */}
        <div className="flex items-center justify-between pb-3 border-b border-gray-200">
          <a
            href="/"
            className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 hover:text-black transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Workspace</span>
          </a>
          <span className="text-[11px] font-mono text-gray-500">
            {packageName}
          </span>
        </div>

        {/* Compact App Info */}
        <div className="flex items-center gap-3 py-1">
          <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-300 flex items-center justify-center text-xl shrink-0 font-bold">
            📱
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold text-black truncate leading-tight">
              {appName}
            </h1>
            <p className="text-xs text-gray-600 truncate">
              Version {version} • Signed Android APK
            </p>
          </div>
        </div>

        {/* Compact Download Action Box */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleDownloadApk}
            disabled={isBuildingApk}
            className="w-full py-3 px-4 rounded-xl bg-black hover:bg-gray-800 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition shadow-sm"
          >
            {isBuildingApk ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Building APK...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download .APK Now</span>
              </>
            )}
          </button>

          {/* Live Progress Indicator */}
          {isBuildingApk && (
            <div className="space-y-1.5 pt-1">
              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div className="bg-black h-2 rounded-full animate-pulse w-3/4"></div>
              </div>
              <p className="text-xs text-black font-medium flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{apkBuildStep || 'Preparing APK package...'}</span>
              </p>
            </div>
          )}

          {/* Success Message & Phone Installation Steps */}
          {apkDownloadedFile && !isBuildingApk && (
            <div className="p-3.5 rounded-xl border border-gray-300 space-y-2.5">
              <div className="flex items-center gap-2 text-black font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-black" />
                <span>✓ {apkDownloadedFile} downloaded!</span>
              </div>

              <div className="space-y-1.5 text-xs text-black">
                <p className="font-bold text-[11px]">How to Install on Phone:</p>
                <div className="space-y-1 text-[11px]">
                  <div className="flex items-start gap-1.5">
                    <span className="font-bold">1.</span>
                    <span>Phone <b>Downloads</b> me jaakar <b>{apkDownloadedFile}</b> par click karein.</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="font-bold">2.</span>
                    <span>Agar Play Protect aaye to <b>&quot;More details&quot; &gt; &quot;Install anyway&quot;</b> dabayein.</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="font-bold">3.</span>
                    <span><b>&quot;Install&quot;</b> dabayein — app ready ho jayega!</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {apkError && (
            <div className="p-3 rounded-xl border border-gray-300 text-xs flex items-center justify-between gap-2">
              <span className="text-black font-medium">{apkError}</span>
              <button
                type="button"
                onClick={handleDownloadApk}
                className="px-2.5 py-1 rounded bg-black text-white font-bold cursor-pointer text-xs"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Small Note */}
        <p className="text-[11px] text-gray-500 text-center pt-2">
          Real signed Android package (.apk) for direct installation on any Android phone.
        </p>

      </div>
    </div>
  );
};
