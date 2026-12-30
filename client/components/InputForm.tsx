"use client";
import { useState } from "react";
import { SubmitHandler, useForm } from "react-hook-form";
import { BACKEND_URL } from "@/lib/geo";

type FormProps = {
  image: FileList;
};

export type SelectedCameraMeta = {
  code: string;
  latitude: number;
  longitude: number;
  address: string;
  city?: string;
};

type InputFormProps = {
  selectedCamera?: SelectedCameraMeta | null;
  onVideoUploaded?: (filename: string) => void;
};

const InputForm = ({ selectedCamera, onVideoUploaded }: InputFormProps) => {
  const [video, setVideo] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const { register, handleSubmit, reset } = useForm<FormProps>();

  const onSubmit: SubmitHandler<FormProps> = async (data) => {
    setErrorMsg("");
    if (!data.image || data.image.length === 0) {
      setErrorMsg("Please select a video file first.");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("image", data.image[0]);

      if (selectedCamera) {
        formData.append("camera_id", selectedCamera.code);
        formData.append("latitude", String(selectedCamera.latitude));
        formData.append("longitude", String(selectedCamera.longitude));
        formData.append("address", selectedCamera.address);
        if (selectedCamera.city) {
          formData.append("city", selectedCamera.city);
        }
      }

      const response = await fetch(`${BACKEND_URL}/api/v1/public/upload-video`, {
        method: "POST",
        body: formData,
      });
      const results = await response.json();
      if (results.status === "success") {
        const streamUrl = `${BACKEND_URL}/api/v1/public/show-video/static/videos/${results.path}`;
        setVideo(streamUrl);
        if (onVideoUploaded) {
          onVideoUploaded(results.path);
        }
      } else {
        setErrorMsg(results.message || "Video upload failed.");
      }
    } catch {
      setErrorMsg("Could not reach Flask backend on port 8080.");
    }
  };

  return (
    <main className="max-w-[900px] min-h-[360px] mx-auto space-y-4">
      {video ? (
        <div className="space-y-3">
          <div className="w-full min-h-[240px] md:min-h-[400px] border-2 rounded-lg border-slate-200 bg-slate-950 p-1 overflow-hidden">
            <img
              src={video}
              alt="YOLOv8 annotated accident detection stream"
              className="w-full h-full object-contain rounded-md"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setVideo(null);
              setFileName("");
              reset();
            }}
            className="text-xs font-semibold text-slate-600 hover:text-red-600 underline"
          >
            Upload another video
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label
              htmlFor="image"
              className="uppercase min-h-[200px] md:min-h-[340px] py-10 px-4 border-4 rounded-lg border-dashed bg-slate-100 hover:bg-slate-200/70 transition flex flex-col items-center justify-center cursor-pointer text-center text-sm font-semibold text-slate-700"
            >
              <span>{fileName || "Click to upload"}</span>
              {fileName && (
                <span className="mt-1 text-xs font-normal normal-case text-slate-500">
                  Ready to submit for YOLOv8 detection
                </span>
              )}
            </label>
            <input
              type="file"
              accept="video/*,image/*"
              {...register("image", {
                onChange: (e) => {
                  const f = e.target.files?.[0];
                  setFileName(f ? f.name : "");
                  setErrorMsg("");
                },
              })}
              id="image"
              className="hidden"
            />
          </div>
          {errorMsg && (
            <p className="text-xs font-semibold text-red-600">{errorMsg}</p>
          )}
          <button
            type="submit"
            className="font-bold py-4 px-8 bg-gray-900 hover:bg-gray-800 transition rounded-md text-white w-full"
          >
            Submit this Video
          </button>
        </form>
      )}
    </main>
  );
};

export default InputForm;
