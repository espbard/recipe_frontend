import React, { useEffect, useState } from "react";
import ServerIface from "../../../ServerIface";
import missing_picture_placeholder from "../../../assets/images/missing_picture_placeholder.png";
import { thumbnail_name } from "../../../common/images";

interface RecipeImageProps {
  // Either the image name stored on the recipe or an already resolved URL.
  image?: string | null;
  alt?: string;
  className?: string;
  // The recipe page shows one large image that is the point of the page, so it
  // is fetched right away. Every other recipe image is a thumbnail or sits
  // below the fold, and waits until it is scrolled into view.
  priority?: boolean;
  // Load the small copy stored next to the image (see common/images) instead
  // of the full image. For lists and other places that show the image small.
  thumbnail?: boolean;
}

const isMissing = (image?: string | null): image is null | undefined =>
  image === undefined ||
  image === null ||
  image === "" ||
  image === "undefined";

// An image that is already a URL has no stored name to derive a thumbnail from.
const isUrl = (image: string) =>
  image.startsWith("http") ||
  image.startsWith("data:") ||
  image.startsWith("/");

// The sources to try in order: the thumbnail when asked for one, then the full
// image, then the placeholder. Images uploaded before thumbnails existed have
// none until scripts/backfill-thumbnails has been run, and fall back to the
// full image.
const candidateSources = (
  image: string | null | undefined,
  thumbnail: boolean
): string[] => {
  if (isMissing(image)) {
    return [missing_picture_placeholder];
  }
  if (isUrl(image)) {
    return [image, missing_picture_placeholder];
  }

  const cdn = new ServerIface().getCdn();
  const sources = [cdn + image, missing_picture_placeholder];
  if (thumbnail) {
    sources.unshift(cdn + thumbnail_name(image));
  }
  return sources;
};

export const RecipeImage: React.FC<RecipeImageProps> = ({
  image,
  alt,
  className,
  priority,
  thumbnail,
}) => {
  const sources = candidateSources(image, thumbnail === true);
  const [attempt, setAttempt] = useState(0);

  // Start from the first source again when the component is reused for
  // another image, as happens when a list is filtered.
  useEffect(() => {
    setAttempt(0);
  }, [image, thumbnail]);

  const tryNextSource = () => {
    setAttempt((current) => Math.min(current + 1, sources.length - 1));
  };

  return (
    <img
      src={sources[Math.min(attempt, sources.length - 1)]}
      alt={alt !== undefined ? alt : "Recipe"}
      className={className}
      loading={priority ? "eager" : "lazy"}
      // Decoding off the main thread keeps a long list of images from blocking
      // scrolling and interaction while they are painted.
      decoding={priority ? "auto" : "async"}
      onError={tryNextSource}
    />
  );
};

export default RecipeImage;
