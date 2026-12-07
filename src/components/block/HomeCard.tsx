import React from 'react'
import { Card, CardBody, Icon, ShapeContainer } from '../expressive'

export default function HomeCard() {
  return (
      <div className="grid grid-cols-3 gap-4">
          <Card className="flex flex-col items-center justify-center" interactive variant="expressive" children={(<CardBody>
              <ShapeContainer shape="squircle" size={48} bg="var(--md-sys-color-primary)" color="var(--md-sys-color-on-primary)">
                  <Icon name="download" size={24} filled />
              </ShapeContainer>
              <p className="mt-4 text-center">Downloads</p>
          </CardBody>)} />
          <Card className="flex flex-col items-center justify-center" interactive variant="expressive" children={(<CardBody>
              <ShapeContainer shape="squircle" size={48} bg="var(--md-sys-color-primary)" color="var(--md-sys-color-on-primary)">
                  <Icon name="picture_as_pdf" size={24} filled />
              </ShapeContainer>
              <p className="mt-4 text-center">Documents</p>
          </CardBody>)} />
          <Card className="flex flex-col items-center justify-center" interactive variant="expressive" children={(<CardBody>
              <ShapeContainer shape="squircle" size={48} bg="var(--md-sys-color-primary)" color="var(--md-sys-color-on-primary)">
                  <Icon name="image" size={24} filled />
              </ShapeContainer>
              <p className="mt-4 text-center">Pictures</p>
          </CardBody>)} />
      </div>
  )
}
