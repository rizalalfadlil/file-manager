import React from 'react'
import { Icon } from '../expressive'

export default function DirectoryTree({ expandTree }: { expandTree: boolean;}) {
  return (
      <nav className="sidebar-tree overflow-y-auto" aria-label="Directory tree">
          <div className="sidebar-tree__item">
              <Icon name="computer" size={18} />
              <span>This PC</span>
              <Icon className="sidebar-tree__disclosure" name="keyboard_arrow_down" size={18} />
          </div>
          <div className="sidebar-tree__branch">
              <div className="sidebar-tree__item">
                  <Icon name="hard_disk" size={18} />
                  <span>SSD (C:)</span>
                  <Icon className="sidebar-tree__disclosure" name="keyboard_arrow_down" size={18} />
              </div>
              <div className="sidebar-tree__branch">
                  <div className="sidebar-tree__item">
                      <Icon name="desktop_windows" size={18} />
                      <span>Desktop</span>
                  </div>
                  <div className="sidebar-tree__item is-selected" aria-current="page">
                      <Icon name="folder" size={18} filled />
                      <span>Documents</span>
                      <Icon
                          className="sidebar-tree__disclosure"
                          name={expandTree ? "keyboard_arrow_down" : "chevron_right"}
                          size={18}
                      />
                  </div>
                  {expandTree && (
                      <div className="sidebar-tree__branch">
                          <div className="sidebar-tree__item">
                              <Icon name="folder" size={18} />
                              <span>Invoices</span>
                          </div>
                          <div className="sidebar-tree__item">
                              <Icon name="folder" size={18} />
                              <span>Personal</span>
                          </div>
                      </div>
                  )}
                  <div className="sidebar-tree__item">
                      <Icon name="download" size={18} />
                      <span>Downloads</span>
                  </div>
                  <div className="sidebar-tree__item">
                      <Icon name="folder" size={18} />
                      <span>Projects</span>
                      <Icon
                          className="sidebar-tree__disclosure"
                          name={expandTree ? "keyboard_arrow_down" : "chevron_right"}
                          size={18}
                      />
                  </div>
                  {expandTree && (
                      <div className="sidebar-tree__branch">
                          <div className="sidebar-tree__item">
                              <Icon name="code" size={18} />
                              <span>file-manager</span>
                          </div>
                          <div className="sidebar-tree__item">
                              <Icon name="folder" size={18} />
                              <span>Assets</span>
                          </div>
                      </div>
                  )}
                  <div className="sidebar-tree__item">
                      <Icon name="image" size={18} />
                      <span>Pictures</span>
                  </div>
              </div>
              <div className="sidebar-tree__item">
                  <Icon name="hard_disk" size={18} />
                  <span>HDD (D:)</span>
              </div>
          </div>
      </nav>
  )
}
