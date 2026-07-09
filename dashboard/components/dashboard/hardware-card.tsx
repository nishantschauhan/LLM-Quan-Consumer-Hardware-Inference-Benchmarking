import { Cpu, HardDrive, MonitorCog, Zap } from "lucide-react";

import type { HardwareInfo } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

interface Props {
  hardware: HardwareInfo | null;
}

function Row({ icon: Icon, label, value }: { icon: typeof Cpu; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </span>
      <span className="truncate text-right font-medium">{value}</span>
    </div>
  );
}

export function HardwareCard({ hardware }: Props) {
  if (!hardware) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Hardware Spec</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Import a results.json to see the test bench&apos;s hardware metadata.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hardware Spec</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="mb-2 text-base font-semibold leading-tight">{hardware.gpu_name}</div>
        <Row icon={HardDrive} label="VRAM" value={`${(hardware.total_vram_mb / 1024).toFixed(1)} GB`} />
        <Row icon={Zap} label="Driver" value={hardware.driver_version} />
        <Row icon={MonitorCog} label="CUDA" value={hardware.cuda_version} />
        <Separator className="my-2" />
        <Row icon={Cpu} label="CPU" value={hardware.cpu} />
        <Row icon={MonitorCog} label="OS" value={hardware.os} />
        <Separator className="my-2" />
        <Row icon={MonitorCog} label="Python" value={hardware.python_version} />
        <Row icon={MonitorCog} label="Torch" value={hardware.torch_version} />
        <Row icon={MonitorCog} label="Transformers" value={hardware.transformers_version} />
      </CardContent>
    </Card>
  );
}
