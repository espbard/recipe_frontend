import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageTemplate from "../../components/templates/PageTemplate/PageTemplate";
import RecipeImage from "../../components/atoms/RecipeImage/RecipeImage";
import ServerIface from "../../ServerIface";
import { useAppDispatch } from "../../redux/hooks";
import { setGlobalLoading, setPopup } from "../../redux/globalSlice";
import { PopUpFunctions } from "../../common/common";
import {
  BabyListItem,
  formatRange,
  listLabel,
  otherList,
  parseListName,
  priceRange,
  totalRange,
} from "../../common/babyList";
import TwinsImg from "../../assets/images/baby_twins.svg";
import useConfirm from "./useConfirm";
import "./BabyList.scss";

const BabyList: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  // Kept in the URL so that coming back from an item returns to its list.
  const list = parseListName(searchParams.get("list"));

  const [items, setItems] = useState<BabyListItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmDialog, confirm] = useConfirm();

  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    let current = true;
    setLoaded(false);
    setItems([]);
    new ServerIface().get("baby_list?list=" + list).then((res) => {
      // Switching lists quickly must not show the slower list's answer.
      if (!current) {
        return;
      }
      if (Array.isArray(res)) {
        setItems(res);
      }
      setLoaded(true);
    });
    dispatch(setGlobalLoading(false));
    return () => {
      current = false;
    };
  }, [list, dispatch]);

  const toggleList = () => {
    setSearchParams(list === "twin" ? {} : { list: "twin" }, {
      replace: true,
    });
  };

  const showError = (message: string) =>
    dispatch(
      setPopup({
        open: true,
        isError: true,
        message,
        onClickLeft: PopUpFunctions.RELOAD,
      })
    );

  const submitNewItem = async () => {
    const name = inputValue.trim();
    if (name.length === 0 || submitting) {
      return;
    }
    setSubmitting(true);
    const iface = new ServerIface();
    const res = await iface.post("baby_list", { name, list });
    setSubmitting(false);
    if (res === undefined || res.id === undefined) {
      showError("Failed to add item to list");
      return;
    }
    setItems((current) => [...current, res]);
    setInputValue("");

    const other = otherList(list);
    const alsoAdd = await confirm({
      title: "Add to both lists?",
      message: 'Also add "' + res.name + '" to ' + listLabel(other) + "?",
    });
    if (!alsoAdd) {
      return;
    }
    const copy = await iface.post("baby_list/" + res.id + "/copy", {});
    if (copy === undefined || copy.id === undefined) {
      showError('Failed to add "' + res.name + '" to ' + listLabel(other));
      return;
    }
    setItems((current) =>
      current.map((item) =>
        item.id === res.id ? { ...item, counterpart_id: copy.id } : item
      )
    );
  };

  const total = totalRange(items);
  const isTwin = list === "twin";

  return (
    <PageTemplate
      content={
        <div id="BabyList" className={isTwin ? "BabyListTwin" : undefined}>
          {confirmDialog}
          <div id="BabyListHeader">
            <h2 id="BabyListTitle">
              {isTwin ? "Twin Shopping List" : "Baby Shopping List"}
            </h2>
            <button
              className={
                "BabyListTwinToggle" + (isTwin ? " BabyListTwinToggleOn" : "")
              }
              aria-pressed={isTwin}
              title={isTwin ? "Show the standard list" : "Show the twin list"}
              onClick={toggleList}
            >
              <img src={TwinsImg} alt="" />
              <span>Twins</span>
            </button>
          </div>
          <div id="BabyListContainer">
            {loaded && items.length === 0 && (
              <p className="BabyListEmpty">
                Nothing here yet. Add the first thing you need below, for
                instance a stroller.
              </p>
            )}
            {items.map((item) => (
              <button
                key={item.id}
                className="BabyListRow"
                onClick={() => navigate("/babylist/" + item.id)}
              >
                <RecipeImage
                  image={item.image}
                  alt={item.name}
                  className="BabyListRowImage"
                />
                <span className="BabyListRowName">{item.name}</span>
                <span className="BabyListRowPrice">
                  {formatRange(priceRange(item.links))}
                </span>
                <span className="BabyListRowChevron" aria-hidden>
                  ›
                </span>
              </button>
            ))}
            <div className="BabyListFooter">
              {items.length > 0 && (
                <div className="BabyListTotal">
                  <span className="BabyListTotalLabel">Total</span>
                  <span className="BabyListTotalPrice">
                    {formatRange(total.range)}
                  </span>
                  {total.unpriced > 0 && total.range !== null && (
                    <span className="BabyListTotalNote">
                      {total.unpriced === 1
                        ? "1 item without prices is not included"
                        : total.unpriced +
                          " items without prices are not included"}
                    </span>
                  )}
                </div>
              )}
              <div className="BabyListInputContainer">
                <input
                  className="BabyListInput"
                  type="text"
                  placeholder="Add an item, e.g. Stroller"
                  maxLength={200}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      submitNewItem();
                    }
                  }}
                />
                <button
                  onClick={submitNewItem}
                  disabled={submitting}
                  className="BabyListButton"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    />
  );
};

export default BabyList;
