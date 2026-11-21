import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageTemplate from "../../components/templates/PageTemplate/PageTemplate";
import RecipeImage from "../../components/atoms/RecipeImage/RecipeImage";
import ErrorPage from "../error_page/ErrorPage";
import ServerIface from "../../ServerIface";
import { useAppDispatch } from "../../redux/hooks";
import { setGlobalLoading, setPopup } from "../../redux/globalSlice";
import { PopUpFunctions } from "../../common/common";
import { IMAGE_MAX_SIZE, resizeImage } from "../../common/images";
import {
  BabyListItem,
  BabyListLink,
  formatPrice,
  formatRange,
  isHttpUrl,
  linkLabel,
  listLabel,
  listPath,
  otherList,
  parsePrice,
  priceRange,
  priceToInput,
} from "../../common/babyList";
import useConfirm from "./useConfirm";
import "./BabyListItemPage.scss";

interface LinkFormValues {
  url: string;
  title: string;
  price: string;
}

interface LinkFormProps {
  initial?: LinkFormValues;
  submitLabel: string;
  // Resolves to true once saved, which clears the form.
  onSubmit: (values: {
    url: string;
    title: string | null;
    price: number | null;
  }) => Promise<boolean>;
  onCancel?: () => void;
}

const EMPTY_FORM: LinkFormValues = { url: "", title: "", price: "" };

const LinkForm: React.FC<LinkFormProps> = ({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}) => {
  const [values, setValues] = useState<LinkFormValues>(initial ?? EMPTY_FORM);
  const [urlError, setUrlError] = useState(false);
  const [priceError, setPriceError] = useState(false);
  // Locks the form while saving, so a slow response cannot clear what has
  // been typed for the next option in the meantime.
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (busy) {
      return;
    }
    const price = parsePrice(values.price);
    const badUrl = !isHttpUrl(values.url);
    const badPrice = price === undefined;
    setUrlError(badUrl);
    setPriceError(badPrice);
    if (badUrl || badPrice) {
      return;
    }
    setBusy(true);
    onSubmit({
      url: values.url.trim(),
      title: values.title.trim() === "" ? null : values.title.trim(),
      price: price ?? null,
    }).then((saved) => {
      setBusy(false);
      if (saved) {
        setValues(EMPTY_FORM);
      }
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      submit();
    }
  };

  return (
    <div className="BabyLinkForm">
      <input
        className={"BabyLinkFormUrl" + (urlError ? " InputHasError" : "")}
        type="url"
        inputMode="url"
        placeholder="https://… link to the product"
        value={values.url}
        onChange={(e) => {
          setValues({ ...values, url: e.target.value });
          setUrlError(false);
        }}
        onKeyDown={onKeyDown}
      />
      <input
        className="BabyLinkFormTitle"
        type="text"
        placeholder="Name (optional)"
        maxLength={200}
        value={values.title}
        onChange={(e) => setValues({ ...values, title: e.target.value })}
        onKeyDown={onKeyDown}
      />
      <input
        className={"BabyLinkFormPrice" + (priceError ? " InputHasError" : "")}
        type="text"
        inputMode="decimal"
        placeholder="Price"
        value={values.price}
        onChange={(e) => {
          setValues({ ...values, price: e.target.value });
          setPriceError(false);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="BabyLinkFormButtons">
        {onCancel && (
          <button className="BabyListTextButton" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="BabyListButton" onClick={submit} disabled={busy}>
          {submitLabel}
        </button>
      </div>
      {(urlError || priceError) && (
        <p className="BabyLinkFormError">
          {urlError
            ? "The link has to start with https:// or http://"
            : "The price has to be a number, like 1299 or 1299,90"}
        </p>
      )}
    </div>
  );
};

const BabyListItemPage: React.FC = () => {
  const { id } = useParams();
  const [item, setItem] = useState<BabyListItem | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState("");
  const [editingLinkId, setEditingLinkId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [uploading, setUploading] = useState(false);
  // An image upload can finish after the name was changed, so saves read the
  // latest item rather than the one from when they started.
  const itemRef = useRef<BabyListItem | null>(null);
  itemRef.current = item;

  const [confirmDialog, confirm] = useConfirm();

  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    const iface = new ServerIface();
    iface.get("baby_list/" + id).then((res) => {
      if (res === undefined || res.id === undefined) {
        setNotFound(true);
        return;
      }
      setItem(res);
      setName(res.name);
    });
    dispatch(setGlobalLoading(false));
  }, [id, dispatch]);

  const showError = (message: string) =>
    dispatch(
      setPopup({
        open: true,
        isError: true,
        message,
        onClickLeft: PopUpFunctions.RELOAD,
      })
    );

  const saveItem = (changes: { name?: string; image?: string | null }) => {
    const current = itemRef.current;
    if (current === null) {
      return Promise.resolve();
    }
    const iface = new ServerIface();
    return iface
      .put("baby_list/" + current.id, {
        name: changes.name ?? current.name,
        image: changes.image !== undefined ? changes.image : current.image,
      })
      .then((res) => {
        if (res !== undefined && res.id !== undefined) {
          setItem(res);
          if (changes.name !== undefined) {
            setName(res.name);
          }
        }
      });
  };

  const startEditingName = () => {
    if (item !== null) {
      setName(item.name);
      setEditingName(true);
    }
  };

  const cancelEditingName = () => {
    if (item !== null) {
      setName(item.name);
    }
    setEditingName(false);
  };

  const saveName = () => {
    if (item === null) {
      return;
    }
    const trimmed = name.trim();
    setEditingName(false);
    if (trimmed === "") {
      setName(item.name);
      return;
    }
    if (trimmed !== item.name) {
      saveItem({ name: trimmed });
    }
  };

  const uploadImage = (file: File) => {
    if (item === null) {
      return;
    }
    // Images are stored under their file name, so a unique one keeps this
    // from overwriting a recipe image (or another item's) of the same name.
    const extension = file.name.includes(".")
      ? file.name.slice(file.name.lastIndexOf("."))
      : "";
    const renamed = new File(
      [file],
      "baby_" + item.id + "_" + Date.now() + extension,
      { type: file.type }
    );

    setUploading(true);
    resizeImage(renamed, IMAGE_MAX_SIZE)
      .then((resized) => new ServerIface().uploadImage(resized))
      .then((res) => {
        // A failed upload shows its own error popup.
        if (res.success && res.message) {
          return saveItem({ image: res.message });
        }
      })
      .catch(() => showError("Failed to upload image"))
      .finally(() => setUploading(false));
  };

  const addLink = (values: {
    url: string;
    title: string | null;
    price: number | null;
  }) => {
    if (item === null) {
      return Promise.resolve(false);
    }
    return new ServerIface()
      .post("baby_list_links", { item_id: item.id, ...values })
      .then((res) => {
        if (res === undefined || res.id === undefined) {
          showError("Failed to add the option");
          return false;
        }
        setItem((current) =>
          current && { ...current, links: [...current.links, res] }
        );
        // Not awaited: the form clears right away, and the question
        // follows.
        offerToCopyLink(values);
        return true;
      });
  };

  const offerToCopyLink = async (values: {
    url: string;
    title: string | null;
    price: number | null;
  }) => {
    const current = itemRef.current;
    if (current === null) {
      return;
    }
    const other = listLabel(otherList(current.list));
    let message = "Also add this option to " + other + "?";
    if (current.counterpart_id === null) {
      message +=
        ' "' +
        current.name +
        '" is not on ' +
        other +
        " yet, so it will be added there with its picture and this option.";
    }

    const yes = await confirm({ title: "Add to both lists?", message });
    if (!yes) {
      return;
    }
    const res = await new ServerIface().post(
      "baby_list/" + current.id + "/copy",
      { link: values }
    );
    if (res === undefined || res.id === undefined) {
      showError("Failed to add the option to " + other);
      return;
    }
    setItem((latest) => latest && { ...latest, counterpart_id: res.id });
  };

  const updateLink = (
    link: BabyListLink,
    values: { url: string; title: string | null; price: number | null }
  ) => {
    return new ServerIface()
      .put("baby_list_links/" + link.id, values)
      .then((res) => {
        if (res === undefined || res.id === undefined) {
          return false;
        }
        setItem(
          (current) =>
            current && {
              ...current,
              links: current.links.map((l) => (l.id === res.id ? res : l)),
            }
        );
        setEditingLinkId(null);
        return true;
      });
  };

  const deleteLink = (link: BabyListLink) => {
    new ServerIface().delete("baby_list_links/" + link.id).then((res) => {
      if (res === undefined) {
        return;
      }
      setItem(
        (current) =>
          current && {
            ...current,
            links: current.links.filter((l) => l.id !== link.id),
          }
      );
    });
  };

  const deleteItem = async () => {
    if (item === null) {
      return;
    }
    const yes = await confirm({
      title: "Confirm",
      message:
        'This will delete "' +
        item.name +
        '" and all of its links from ' +
        listLabel(item.list) +
        ". Are you sure you want to continue?",
      yesText: "Delete",
      noText: "Cancel",
      danger: true,
    });
    if (!yes) {
      return;
    }
    // iface.delete shows its own error popup on failure.
    const res = await new ServerIface().delete("baby_list/" + item.id);
    if (res !== undefined) {
      navigate(listPath(item.list), { replace: true });
    }
  };

  if (notFound) {
    return <ErrorPage message="Item not found" returnToHome />;
  }

  // Cheapest first, options without a price last.
  const links = item
    ? [...item.links].sort((a, b) => {
        if (a.price === null) return b.price === null ? a.id - b.id : 1;
        if (b.price === null) return -1;
        return a.price - b.price || a.id - b.id;
      })
    : [];

  return (
    <PageTemplate
      hasBackButton
      content={
        <div id="BabyListItemPage">
          {confirmDialog}
          {item !== null && (
            <div id="BabyListItemContent">
              <div className="BabyItemHeader">
                <span className="BabyItemListBadge">
                  {item.list === "twin" ? "Twin list" : "Standard list"}
                </span>
                <label
                  className={
                    "BabyItemImage" + (uploading ? " BabyItemImageBusy" : "")
                  }
                  title="Change picture"
                >
                  <RecipeImage image={item.image} alt={item.name} priority />
                  <span className="BabyItemImageHint">
                    {uploading
                      ? "Uploading…"
                      : item.image
                      ? "Change picture"
                      : "Add picture"}
                  </span>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    style={{ display: "none" }}
                    disabled={uploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        uploadImage(file);
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
                {editingName ? (
                  <div className="BabyItemNameRow BabyItemNameRowEditing">
                    <input
                      className="BabyItemNameInput"
                      aria-label="Item name"
                      maxLength={200}
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          saveName();
                        } else if (e.key === "Escape") {
                          cancelEditingName();
                        }
                      }}
                    />
                    <button
                      className="BabyItemNameAction"
                      aria-label="Save name"
                      title="Save"
                      onClick={saveName}
                    >
                      ✔︎
                    </button>
                    <button
                      className="BabyItemNameAction BabyItemNameCancel"
                      aria-label="Cancel"
                      title="Cancel"
                      onClick={cancelEditingName}
                    >
                      ✖︎
                    </button>
                  </div>
                ) : (
                  <div className="BabyItemNameRow">
                    <h2 className="BabyItemName">{item.name}</h2>
                    <button
                      className="BabyItemNameAction"
                      aria-label="Edit name"
                      title="Edit name"
                      onClick={startEditingName}
                    >
                      ✎
                    </button>
                  </div>
                )}
                <div className="BabyItemRange">
                  {formatRange(priceRange(item.links))}
                </div>
              </div>

              <h3 className="BabyItemSectionTitle">Options</h3>
              {links.length === 0 && (
                <p className="BabyItemEmpty">
                  Add links to shops that sell this, with their price, to
                  compare them.
                </p>
              )}
              <ul className="BabyLinkList">
                {links.map((link) =>
                  editingLinkId === link.id ? (
                    <li key={link.id} className="BabyLinkRow">
                      <LinkForm
                        initial={{
                          url: link.url,
                          title: link.title ?? "",
                          price: priceToInput(link.price),
                        }}
                        submitLabel="Save"
                        onSubmit={(values) => updateLink(link, values)}
                        onCancel={() => setEditingLinkId(null)}
                      />
                    </li>
                  ) : (
                    <li key={link.id} className="BabyLinkRow">
                      <a
                        className="BabyLinkLabel"
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {linkLabel(link)} <span aria-hidden>↗</span>
                      </a>
                      <span className="BabyLinkPrice">
                        {link.price === null ? "–" : formatPrice(link.price)}
                      </span>
                      <button
                        className="BabyLinkAction"
                        aria-label="Edit link"
                        onClick={() => setEditingLinkId(link.id)}
                      >
                        ✎
                      </button>
                      <button
                        className="BabyLinkAction BabyLinkDelete"
                        aria-label="Delete link"
                        onClick={() => deleteLink(link)}
                      >
                        X
                      </button>
                    </li>
                  )
                )}
              </ul>

              <h3 className="BabyItemSectionTitle">Add an option</h3>
              <LinkForm submitLabel="Add" onSubmit={addLink} />

              <button
                className="BabyListTextButton BabyItemDelete"
                onClick={deleteItem}
              >
                Delete item
              </button>
            </div>
          )}
        </div>
      }
    />
  );
};

export default BabyListItemPage;
