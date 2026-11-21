import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageTemplate from "../../components/templates/PageTemplate/PageTemplate";
import RecipeImage from "../../components/atoms/RecipeImage/RecipeImage";
import ServerIface from "../../ServerIface";
import { useAppDispatch } from "../../redux/hooks";
import { setGlobalLoading, setPopup } from "../../redux/globalSlice";
import { PopUpFunctions } from "../../common/common";
import {
  BabyListItem,
  formatRange,
  priceRange,
  totalRange,
} from "../../common/babyList";
import "./BabyList.scss";

const BabyList: React.FC = () => {
  const [items, setItems] = useState<BabyListItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    const iface = new ServerIface();
    iface.get("baby_list").then((res) => {
      if (Array.isArray(res)) {
        setItems(res);
      }
      setLoaded(true);
    });
    dispatch(setGlobalLoading(false));
  }, [dispatch]);

  const submitNewItem = () => {
    const name = inputValue.trim();
    if (name.length === 0 || submitting) {
      return;
    }
    setSubmitting(true);
    const iface = new ServerIface();
    iface.post("baby_list", { name }).then((res) => {
      setSubmitting(false);
      if (res === undefined || res.id === undefined) {
        dispatch(
          setPopup({
            open: true,
            isError: true,
            message: "Failed to add item to list",
            onClickLeft: PopUpFunctions.RELOAD,
          })
        );
        return;
      }
      setItems((current) => [...current, { ...res, links: res.links ?? [] }]);
      setInputValue("");
    });
  };

  const total = totalRange(items);

  return (
    <PageTemplate
      content={
        <div id="BabyList">
          <h2 id="BabyListTitle">Baby Shopping List</h2>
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
