import { SegmentationPOC } from "../../../components/segmentation-poc/SegmentationPOC";

export const metadata = {
  title: "Hair Segmentation POC | BarberKece",
};

export default function SegmentationPOCPage() {
  return (
    <main className="min-h-screen bg-bk-canvas py-8">
      <div className="container mx-auto px-4">
        <div className="text-center mb-8">
          <h1 className="font-barlow font-bold text-3xl text-bk-ink mb-2">
            HAIR SEGMENTATION POC
          </h1>
          <p className="font-inter text-bk-ink/70">
            Isolated Phase A Diagnostic
          </p>
        </div>
        <SegmentationPOC />
      </div>
    </main>
  );
}
