import React, { JSX, useEffect } from "react";
import NavBar from "../../organisms/NavBar/NavBar";
import ServerIface from "../../../ServerIface";
import ErrorPage from "../../../pages/error_page/ErrorPage";
import "./PageTemplate.scss";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import { setServerConnection } from "../../../redux/globalSlice";
import PopUp from "../../molecules/PopUp/PopUp";
import { useNavigate } from "react-router-dom";
interface PageTemplateProps {
  content: JSX.Element | undefined;
  // The back button lies over the top left of the content, where it stays
  // put while the page scrolls, instead of taking up a row of its own.
  hasBackButton?: boolean;
}

const PageTemplate: React.FC<PageTemplateProps> = ({
  content,
  hasBackButton,
}) => {
  const [popupOpen, setPopupOpen] = React.useState(false);
  const popup = useAppSelector((state) => state.global.popup);
  const [serverConnected, setServerConnected] = React.useState(true);
  const dispatch = useAppDispatch();

  const server_connection = useAppSelector(
    (state) => state.global.server_connection
  );

  const loading = useAppSelector((state) => state.global.loading);
  const globalLoading = useAppSelector((state) => state.global.loadingGlobal);

  useEffect(() => {
    if (popup.open) {
      setPopupOpen(true);
    } else {
      setPopupOpen(false);
    }
  }, [popup.open]);

  useEffect(() => {
    function connectToServer() {
      let iface = new ServerIface();
      iface.connect().then((res) => {
        if (res !== undefined) {
          setServerConnected(true);
          dispatch(setServerConnection(true));
        } else {
          setServerConnected(false);
        }
      });
    }
    if (server_connection) {
      if (!serverConnected) {
        setServerConnected(true);
      }
    } else {
      connectToServer();
    }
  }, []);

  const navigate = useNavigate();

  const getContent = () => {
    return (
      <div id="PageTemplate">
        {(globalLoading || loading) && (
          <div id="LoadingPopUp">
            <div className="LoadIcon"></div>
          </div>
        )}
        {!serverConnected && !loading && !globalLoading ? (
          <ErrorPage
            key="error-page"
            message={"Failed to connect to the server"}
          />
        ) : (
          <div id="PageContent">
            <NavBar />
            {popupOpen && (
              <PopUp
                key={popup.message}
                title={
                  popup.title
                    ? popup.title
                    : popup.isError
                    ? "Error"
                    : "Success"
                }
                isError={popup.isError}
                text={popup.message}
                leftButtonText={
                  popup.leftButtonText
                    ? popup.leftButtonText
                    : popup.isError
                    ? "Reload"
                    : "Ok"
                }
                rightButtonText={
                  popup.rightButtonText ? popup.rightButtonText : "Close"
                }
                singleButton={popup.singleButton}
              />
            )}
            {/* The wrapper does not scroll, so the back button positioned
                in it stays where it is while #MainContent scrolls. */}
            <div id="MainContentWrapper">
              {hasBackButton && (
                // A drawn arrow rather than the "←" character: where a text
                // glyph sits in its line depends on the font, which left it
                // visibly off centre on some phones.
                <button
                  className="BackButton"
                  aria-label="Back"
                  onClick={() => navigate(-1)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M19 12H5M11 6l-6 6 6 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}
              <div id="MainContent">{content}</div>
            </div>
          </div>
        )}
      </div>
    );
  };
  try {
    return getContent();
  } catch (error) {
    console.error(error);
    return <></>;
  }
};

export default PageTemplate;
